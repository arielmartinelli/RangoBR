import "server-only";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_MODE, SUPABASE_SERVICE_KEY, SUPABASE_URL } from "../env";
import { load, save } from "../db/demo";
import { OpsError } from "./errors";
import type { TableName } from "./types";

/**
 * Acceso mínimo a las tablas del Rango Garçom, con dos implementaciones:
 * el archivo JSON del modo demo y Supabase (con la clave de servicio).
 *
 * IMPORTANTE: con Supabase esto se saltea RLS. Solo se llama desde lib/ops/service.ts,
 * que antes verifica quién es (token de la mesa para el cliente, rol para el equipo)
 * y siempre filtra por restaurant_id.
 */
type Row = Record<string, unknown>;
export type Query = {
  /** columna = valor */
  match?: Row;
  /** columna IN (valores) */
  in?: Record<string, unknown[]>;
  /** columna >= valor (fechas ISO) */
  gte?: Record<string, string>;
  /** columna < valor (fechas ISO) */
  lt?: Record<string, string>;
  order?: string;
  desc?: boolean;
  limit?: number;
};

export interface Store {
  list<T>(table: TableName, q?: Query): Promise<T[]>;
  insert<T>(table: TableName, rows: Row | Row[]): Promise<T[]>;
  update(table: TableName, match: Row, patch: Row): Promise<void>;
  remove(table: TableName, match: Row): Promise<void>;
  /** pedido + ítems, todo o nada; false si ese envío (client_ref) ya había entrado */
  placeOrder(order: Row & { id: string }, items: Row[]): Promise<boolean>;
}

/* ---------------- modo demo ---------------- */
const DEFAULTS: Partial<Record<TableName, () => Row>> = {
  sectors: () => ({ position: 0 }),
  stations: () => ({ position: 0 }),
  dining_tables: () => ({ sector_id: null, position: 0 }),
  table_sessions: () => ({ waiter_id: null, status: "open", opened_at: new Date().toISOString(), closed_at: null, guest_ok: true }),
  tabs: () => ({ created_at: new Date().toISOString() }),
  orders: () => ({ tab_id: null, created_by: null, created_at: new Date().toISOString() }),
  order_items: () => ({ notes: "", options: "", status: "queued", created_at: new Date().toISOString(), started_at: null, ready_at: null, delivered_at: null }),
  service_calls: () => ({ note: "", waiter_id: null, escalated: false, status: "open", created_at: new Date().toISOString(), resolved_at: null }),
  payments: () => ({ service_fee_cents: 0, created_by: null, created_at: new Date().toISOString() }),
  push_subscriptions: () => ({ created_at: new Date().toISOString() }),
  members: () => ({ name: "", email: "", on_shift: false, last_assigned_at: null }),
  access_links: () => ({ used_at: null, created_at: new Date().toISOString() }),
};
const HAS_ID: TableName[] = ["sectors", "stations", "dining_tables", "table_sessions", "tabs", "orders", "order_items", "service_calls", "payments", "push_subscriptions", "categories", "products", "restaurants", "access_links"];

function matches(row: Row, q: Query = {}) {
  for (const [k, v] of Object.entries(q.match ?? {})) if ((row[k] ?? null) !== v) return false;
  for (const [k, vs] of Object.entries(q.in ?? {})) if (!vs.includes(row[k])) return false;
  for (const [k, v] of Object.entries(q.gte ?? {})) if (!(String(row[k] ?? "") >= v)) return false;
  for (const [k, v] of Object.entries(q.lt ?? {})) if (!(String(row[k] ?? "") < v)) return false;
  return true;
}

/** el JSON del demo visto como tablas sueltas */
const tables = async () => (await load()) as unknown as Record<string, Row[] | undefined>;

const demoStore: Store = {
  async list<T>(table: TableName, q: Query = {}) {
    const db = await tables();
    let rows = (db[table] ?? []).filter((r) => matches(r, q));
    if (q.order) {
      const k = q.order;
      rows = [...rows].sort((a, b) => (String(a[k] ?? "") < String(b[k] ?? "") ? -1 : String(a[k] ?? "") > String(b[k] ?? "") ? 1 : 0) * (q.desc ? -1 : 1));
      if (typeof rows[0]?.[k] === "number") rows.sort((a, b) => ((a[k] as number) - (b[k] as number)) * (q.desc ? -1 : 1));
    }
    if (q.limit) rows = rows.slice(0, q.limit);
    return structuredClone(rows) as T[];
  },
  async insert<T>(table: TableName, input: Row | Row[]) {
    const db = await tables();
    const list = (db[table] ??= []);
    const out: Row[] = (Array.isArray(input) ? input : [input]).map((r) => ({ ...(DEFAULTS[table]?.() ?? {}), ...(HAS_ID.includes(table) && !r.id ? { id: randomUUID() } : {}), ...r }));
    // como el índice único de Postgres: una sola sesión abierta por mesa
    if (table === "table_sessions" && out.some((r) => list.some((x) => x.table_id === r.table_id && x.status === "open"))) throw new Error("duplicate key: mesa já aberta");
    if (table === "push_subscriptions") for (const r of out) db[table] = db[table]!.filter((x) => x.endpoint !== r.endpoint);
    db[table]!.push(...out);
    await save();
    return structuredClone(out) as T[];
  },
  async update(table, match, patch) {
    const db = await tables();
    for (const r of db[table] ?? []) if (matches(r, { match })) Object.assign(r, patch);
    await save();
  },
  async remove(table, match) {
    const db = await tables();
    db[table] = (db[table] ?? []).filter((r) => !matches(r, { match }));
    await save();
  },
  async placeOrder(order, items) {
    if (order.client_ref && (await tables()).orders?.some((o) => o.restaurant_id === order.restaurant_id && o.client_ref === order.client_ref)) return false;
    await this.insert("orders", order);
    await this.insert("order_items", items.map((i) => ({ ...i, restaurant_id: order.restaurant_id, order_id: order.id, session_id: order.session_id, tab_id: order.tab_id })));
    return true;
  },
};

/* ---------------- Supabase ---------------- */
let client: SupabaseClient | null = null;
function admin() {
  if (!SUPABASE_SERVICE_KEY) throw new Error("O Rango Garçom precisa da SUPABASE_SERVICE_ROLE_KEY configurada no servidor.");
  return (client ??= createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } }));
}
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
function pageOf(table: TableName, q: Query) {
  let req = admin().from(table).select("*");
  if (q.match) for (const [k, v] of Object.entries(q.match)) req = v === null ? req.is(k, null) : req.eq(k, v);
  for (const [k, vs] of Object.entries(q.in ?? {})) req = req.in(k, vs.length ? vs : ["00000000-0000-0000-0000-000000000000"]);
  for (const [k, v] of Object.entries(q.gte ?? {})) req = req.gte(k, v);
  for (const [k, v] of Object.entries(q.lt ?? {})) req = req.lt(k, v);
  if (q.order) req = req.order(q.order, { ascending: !q.desc });
  // segundo orden fijo, para que las tandas no repitan ni salteen filas
  return HAS_ID.includes(table) ? req.order("id") : req;
}
const supabaseStore: Store = {
  async list<T>(table: TableName, q: Query = {}) {
    // la API devuelve 1000 filas como máximo: si hay más, se piden por tandas
    const PAGE = 1000, max = q.limit ?? 20_000, out: T[] = [];
    while (out.length < max) {
      const size = Math.min(PAGE, max - out.length);
      const rows = check(await pageOf(table, q).range(out.length, out.length + size - 1)) as T[];
      out.push(...rows);
      if (rows.length < size) break;
    }
    return out;
  },
  async insert<T>(table: TableName, rows: Row | Row[]) {
    if (table === "push_subscriptions") return check(await admin().from(table).upsert(rows, { onConflict: "endpoint" }).select()) as T[];
    return check(await admin().from(table).insert(rows).select()) as T[];
  },
  async update(table, match, patch) {
    let req = admin().from(table).update(patch);
    for (const [k, v] of Object.entries(match)) req = v === null ? req.is(k, null) : req.eq(k, v);
    check(await req);
  },
  async remove(table, match) {
    let req = admin().from(table).delete();
    for (const [k, v] of Object.entries(match)) req = v === null ? req.is(k, null) : req.eq(k, v);
    check(await req);
  },
  async placeOrder(order, items) {
    return Boolean(check(await admin().rpc("place_order", { p_order: order, p_items: items })));
  },
};

export const store: Store = DEMO_MODE ? demoStore : supabaseStore;

/** crea el usuario de un miembro del equipo (con contraseña) y devuelve su id */
export async function createStaffUser(email: string, password: string): Promise<string> {
  if (DEMO_MODE) {
    const db = await load();
    let u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (u) throw new OpsError("Esse e-mail já tem uma conta no Rango. Use outro e-mail.");
    u = { id: randomUUID(), email, password, platform_admin: false };
    db.users.push(u);
    await save();
    return u.id;
  }
  const res = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (res.error || !res.data.user) {
    if (/already|registered|exists/i.test(res.error?.message ?? "")) throw new OpsError("Esse e-mail já tem uma conta no Rango. Use outro e-mail.");
    throw new OpsError("Não foi possível criar o usuário. Confira o e-mail e tente de novo.");
  }
  return res.data.user.id;
}

/** borra el usuario si ya no pertenece a ningún restaurante */
export async function deleteStaffUserIfOrphan(userId: string) {
  const left = await store.list("members", { match: { user_id: userId } });
  if (left.length) return;
  if (DEMO_MODE) {
    const db = await load();
    db.users = db.users.filter((u) => u.id !== userId || u.platform_admin);
    await save();
    return;
  }
  await admin().auth.admin.deleteUser(userId);
}

/** usuario por e-mail (para "Esqueci minha senha"); null si no existe */
export async function findUserByEmail(email: string): Promise<{ id: string; email: string } | null> {
  const e = email.trim().toLowerCase();
  if (!e) return null;
  if (DEMO_MODE) {
    const u = (await load()).users.find((x) => x.email.toLowerCase() === e);
    return u ? { id: u.id, email: u.email } : null;
  }
  const m = (await store.list<{ user_id: string; email: string }>("members", { match: { email: e }, limit: 1 }))[0];
  if (m) return { id: m.user_id, email: e };
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin().auth.admin.listUsers({ page, perPage: 1000 });
    const u = data.users.find((x) => x.email?.toLowerCase() === e);
    if (u) return { id: u.id, email: e };
    if (data.users.length < 1000) break;
  }
  return null;
}

/** e-mail de un usuario por id */
export async function userEmail(userId: string): Promise<string | null> {
  if (DEMO_MODE) return (await load()).users.find((x) => x.id === userId)?.email ?? null;
  const { data } = await admin().auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

export async function setStaffPassword(userId: string, password: string) {
  if (DEMO_MODE) {
    const db = await load();
    const u = db.users.find((x) => x.id === userId);
    if (u) { u.password = password; await save(); }
    return;
  }
  const res = await admin().auth.admin.updateUserById(userId, { password });
  if (res.error) throw new Error(res.error.message);
}
