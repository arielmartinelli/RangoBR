import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { isOpen } from "../billing";
import { db } from "../db";
import type { Category, Product, Restaurant } from "../db/types";
import { parseOptions, resolveOptions } from "../options";
import { normPixKey, pixCode } from "../pix";
import { addDays, businessDay, businessRange, isDay } from "../time";
import { normUsername, STAFF_PASSWORD_MIN, staffEmail, staffUsername, USERNAME_RE } from "../staff-id";
import { OpsError } from "./errors";
import { notify } from "./push";
import { createStaffUser, deleteStaffUserIfOrphan, setStaffPassword, store } from "./store";
import type {
  CallType, DiningTable, ItemStatus, Member, Order, OrderItem, Payment, PayMethod, PushSub, Role, Sector,
  SectorWaiter, ServiceCall, Station, Tab, TableSession,
} from "./types";

/**
 * Lógica del Rango Garçom. Todo lo que escribe pasa por acá, después de verificar quién pide:
 *  - el cliente de la mesa: por el token del QR de esa mesa (guest*);
 *  - el equipo: por su rol en el restaurante (StaffCtx, ver ./staff.ts).
 * Todas las consultas filtran por restaurant_id.
 */

export { OpsError };
const fail = (msg: string): never => { throw new OpsError(msg); };
const now = () => new Date().toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();
const ESCALATE_MIN = 3;

export type StaffCtx = { userId: string; role: Role; restaurant: Restaurant; name: string };
const can = (ctx: StaffCtx, ...roles: Role[]) => roles.includes(ctx.role);
const must = (ctx: StaffCtx, ...roles: Role[]) => { if (!can(ctx, ...roles)) fail("Você não tem permissão para isso."); };
const ADMIN: Role[] = ["owner", "manager"];
const FLOOR: Role[] = ["owner", "manager", "cashier", "waiter"];
const KITCHEN: Role[] = ["owner", "manager", "kitchen"];
/** la recepção ve la cocina para saber qué falta, pero no la maneja */
const KITCHEN_VIEW: Role[] = [...KITCHEN, "cashier"];

/* ============================== consultas base ============================== */

export async function listMembers(rid: string): Promise<Member[]> {
  const rows = await store.list<Partial<Member> & { user_id: string; role: Role }>("members", { match: { restaurant_id: rid } });
  return rows.map((m) => ({ restaurant_id: rid, user_id: m.user_id, role: m.role, name: m.name ?? "", email: m.email ?? "", on_shift: Boolean(m.on_shift), last_assigned_at: m.last_assigned_at ?? null }));
}
export const memberName = (m?: Pick<Member, "name" | "email"> | null) => (m ? m.name || m.email.split("@")[0] : "");

async function tablesOf(rid: string) {
  const list = await store.list<DiningTable>("dining_tables", { match: { restaurant_id: rid } });
  return list.sort(byLabel);
}
/** "2" antes que "10"; los textos ("Balcão") al final */
function byLabel(a: { label: string; position?: number }, b: { label: string; position?: number }) {
  const na = Number(a.label), nb = Number(b.label);
  if (!isNaN(na) && !isNaN(nb)) return na - nb;
  if (!isNaN(na)) return -1;
  if (!isNaN(nb)) return 1;
  return a.label.localeCompare(b.label, "pt-BR");
}
const openSessions = (rid: string) => store.list<TableSession>("table_sessions", { match: { restaurant_id: rid, status: "open" } });
const sessionItems = (rid: string, ids: string[]) => store.list<OrderItem>("order_items", { match: { restaurant_id: rid }, in: { session_id: ids }, order: "created_at" });
const sessionCalls = (rid: string) => store.list<ServiceCall>("service_calls", { match: { restaurant_id: rid, status: "open" }, order: "created_at" });

/* ============================== mesa: abrir y asignar garçom ============================== */

/**
 * Elige el garçom de una mesa que se abre:
 *  - por praça: entre los garçons de turno asignados al sector de la mesa (si no hay, entre todos);
 *  - por rodízio: entre todos los de turno.
 * Gana el que tiene menos mesas abiertas; si empatan, el que tiene menos platos pendientes en ellas
 * (en cola, preparando o listos sin entregar); y si siguen empatados, el que hace más que no recibe una.
 */
async function pickWaiter(r: Restaurant, table: DiningTable): Promise<string | null> {
  let pool = (await listMembers(r.id)).filter((m) => m.role === "waiter" && m.on_shift);
  if (!pool.length) return null;
  if (r.assignment_mode === "sector" && table.sector_id) {
    const sw = await store.list<SectorWaiter>("sector_waiters", { match: { restaurant_id: r.id, sector_id: table.sector_id } });
    const inSector = pool.filter((m) => sw.some((x) => x.user_id === m.user_id));
    if (inSector.length) pool = inSector;
  }
  const open = await openSessions(r.id);
  const items = open.length ? await sessionItems(r.id, open.map((s) => s.id)) : [];
  const tablesOfW = (id: string) => open.filter((s) => s.waiter_id === id);
  const load = (id: string) => tablesOfW(id).length;
  const pending = (id: string) => { const sids = new Set(tablesOfW(id).map((s) => s.id)); return items.filter((i) => sids.has(i.session_id) && (i.status === "queued" || i.status === "preparing" || i.status === "ready")).length; };
  pool.sort((a, b) => load(a.user_id) - load(b.user_id) || pending(a.user_id) - pending(b.user_id) || (a.last_assigned_at ?? "").localeCompare(b.last_assigned_at ?? ""));
  return pool[0].user_id;
}

/** `unconfirmed`: la abre un llamado del QR en un local que solo toma pedidos en mesas abiertas por el equipo */
async function openSession(r: Restaurant, table: DiningTable, waiterId?: string | null, unconfirmed = false): Promise<TableSession> {
  const [cur] = await store.list<TableSession>("table_sessions", { match: { restaurant_id: r.id, table_id: table.id, status: "open" } });
  if (cur) return cur;
  const waiter = waiterId ?? (await pickWaiter(r, table));
  try {
    const [s] = await store.insert<TableSession>("table_sessions", { restaurant_id: r.id, table_id: table.id, waiter_id: waiter, status: "open", opened_at: now(), ...(unconfirmed ? { guest_ok: false } : {}) });
    if (waiter) await store.update("members", { restaurant_id: r.id, user_id: waiter }, { last_assigned_at: now() });
    return s;
  } catch (e) {
    // dos personas de la misma mesa pidieron a la vez: ya la abrió la otra
    const [again] = await store.list<TableSession>("table_sessions", { match: { restaurant_id: r.id, table_id: table.id, status: "open" } });
    if (again) return again;
    throw e;
  }
}

/** a quién avisar: el garçom de la mesa o, si no tiene, todos los garçons de turno */
async function whoToNotify(rid: string, session: Pick<TableSession, "waiter_id">, everyone = false) {
  if (session.waiter_id && !everyone) return [session.waiter_id];
  return (await listMembers(rid)).filter((m) => m.on_shift && (m.role === "waiter" || m.role === "manager")).map((m) => m.user_id);
}

/** comanda por nombre: "Ana" y "ana " son la misma */
async function tabFor(rid: string, sessionId: string, label: string): Promise<Tab> {
  const clean = label.replace(/\s+/g, " ").trim().slice(0, 30);
  const tabs = await store.list<Tab>("tabs", { match: { restaurant_id: rid, session_id: sessionId } });
  const found = tabs.find((t) => t.label.toLowerCase() === clean.toLowerCase());
  if (found) return found;
  const [t] = await store.insert<Tab>("tabs", { restaurant_id: rid, session_id: sessionId, label: clean, created_at: now() });
  return t;
}

export type OrderLine = { product_id: string; qty: number; notes?: string; options?: string[] };
const needsOpenTable = (r: Restaurant) => r.guest_orders === "open_table";

async function placeOrder(r: Restaurant, table: DiningTable, tabLabel: string, lines: OrderLine[], source: Order["source"], by: string | null, ref: string | null, waiterIfNew?: string | null) {
  if (!Array.isArray(lines) || !lines.length) fail("O pedido está vazio.");
  if (lines.length > 30) fail("Pedido grande demais. Envie em duas vezes.");
  for (const l of lines) {
    const qty = Math.floor(Number(l.qty));
    if (typeof l.product_id !== "string" || !(qty >= 1 && qty <= 20)) fail("Quantidade inválida.");
  }
  // reintento de un envío que ya entró (doble toque o señal cortada): se responde lo mismo, sin otro pedido
  const clientRef = ref && /^[A-Za-z0-9-]{8,64}$/.test(ref) ? ref : null;
  const again = async () => {
    const [o] = await store.list<Order>("orders", { match: { restaurant_id: r.id, client_ref: clientRef }, limit: 1 });
    const [s] = o ? await store.list<TableSession>("table_sessions", { match: { id: o.session_id } }) : [];
    const [t] = o?.tab_id ? await store.list<Tab>("tabs", { match: { id: o.tab_id } }) : [];
    return s?.table_id === table.id && t ? { session: s, tab: t } : null;
  };
  if (clientRef) { const sent = await again(); if (sent) return sent; }

  const ids = [...new Set(lines.map((l) => l.product_id))];
  const [products, categories] = await Promise.all([
    store.list<Product>("products", { match: { restaurant_id: r.id }, in: { id: ids } }),
    store.list<Category>("categories", { match: { restaurant_id: r.id } }),
  ]);
  for (const id of ids) {
    const p = products.find((x) => x.id === id);
    if (!p) fail("Um dos itens não existe mais. Atualize o cardápio.");
    if (!p!.available) fail(`${p!.name} acabou de esgotar. Tire do pedido e envie de novo.`);
  }
  const wanted = lines.map((l) => {
    const p = products.find((x) => x.id === l.product_id)!;
    const opt = resolveOptions(parseOptions(p.options), l.options);
    if (!opt.ok) return fail(`${p.name}: confira a escolha de “${opt.group}”.`);
    return { p, qty: Math.floor(Number(l.qty)), notes: String(l.notes ?? "").replace(/\s+/g, " ").trim().slice(0, 140), opt };
  });

  const session = await openSession(r, table, waiterIfNew);
  if (!session.waiter_id) {
    const w = waiterIfNew ?? (await pickWaiter(r, table));
    if (w) {
      session.waiter_id = w;
      await store.update("table_sessions", { id: session.id, restaurant_id: r.id }, { waiter_id: w });
      await store.update("service_calls", { session_id: session.id, restaurant_id: r.id, status: "open" }, { waiter_id: w });
      await store.update("members", { restaurant_id: r.id, user_id: w }, { last_assigned_at: now() });
    }
  }
  // freno contra pedidos repetidos sin querer o abuso del QR
  const recent = await store.list<Order>("orders", { match: { restaurant_id: r.id, session_id: session.id }, gte: { created_at: minutesAgo(1) } });
  if (source === "customer" && recent.length >= 5) fail("Muitos pedidos seguidos. Espere um minutinho ou chame o garçom.");

  const tab = await tabFor(r.id, session.id, tabLabel || `Mesa ${table.label}`);
  const rows = wanted.map(({ p, qty, notes, opt }) => ({
    product_id: p.id, name: p.name, qty, unit_price_cents: p.price_cents + opt.extra, notes, options: opt.label,
    station_id: categories.find((c) => c.id === p.category_id)?.station_id ?? null,
  }));
  const isNew = await store.placeOrder({ id: randomUUID(), restaurant_id: r.id, session_id: session.id, tab_id: tab.id, source, created_by: by, client_ref: clientRef }, rows);
  if (!isNew) return (await again()) ?? { session, tab };

  const summary = rows.map((x) => `${x.qty}× ${x.name}`).join(", ");
  if (source === "customer") {
    await notify(r.id, await whoToNotify(r.id, session), { title: `Mesa ${table.label} · novo pedido`, body: `${tab.label}: ${summary}`.slice(0, 180), tag: `pedido-${table.id}` });
  } else if (session.waiter_id && by && by !== session.waiter_id) {
    await notify(r.id, [session.waiter_id], { title: `Mesa ${table.label} · pedido lançado`, body: `${tab.label}: ${summary}`.slice(0, 180), tag: `pedido-${table.id}` });
  }
  return { session, tab };
}

/* ============================== cliente en la mesa ============================== */

export type GuestCtx = { restaurant: Restaurant; table: DiningTable };

/** la mesa del QR. Solo existe para restaurantes con el plan Garçom activo. */
export async function guestTable(slug: string, token: string): Promise<GuestCtx | null> {
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(token)) return null;
  const restaurant = await db.getRestaurantBySlug(slug);
  if (!restaurant || restaurant.plan !== "garcom" || !isOpen(restaurant)) return null;
  const [table] = await store.list<DiningTable>("dining_tables", { match: { restaurant_id: restaurant.id, token } });
  return table ? { restaurant, table } : null;
}

export async function guestOrder(g: GuestCtx, tabLabel: string, lines: OrderLine[], ref: string | null = null) {
  if (needsOpenTable(g.restaurant)) {
    const [s] = await store.list<TableSession>("table_sessions", { match: { restaurant_id: g.restaurant.id, table_id: g.table.id, status: "open" } });
    if (!s || s.guest_ok === false) fail("Chame o garçom para abrir a mesa. Depois é só enviar o pedido.");
  }
  const { tab, session } = await placeOrder(g.restaurant, g.table, tabLabel, lines, "customer", null, ref);
  return { session_id: session.id, tab: tab.label };
}

export async function guestCall(g: GuestCtx, type: CallType, note = "") {
  if (type !== "waiter" && type !== "bill") fail("Chamado inválido.");
  const session = await openSession(g.restaurant, g.table, undefined, needsOpenTable(g.restaurant));
  const clean = note.replace(/\s+/g, " ").trim().slice(0, 120);
  const [open] = await store.list<ServiceCall>("service_calls", { match: { restaurant_id: g.restaurant.id, session_id: session.id, type, status: "open" } });
  if (open) {
    // ya había un llamado igual: no se duplica (si cambió la forma de pago, se actualiza)
    if (clean && clean !== open.note) await store.update("service_calls", { id: open.id }, { note: clean });
    return { already: true };
  }
  await store.insert("service_calls", { restaurant_id: g.restaurant.id, session_id: session.id, table_id: g.table.id, type, note: clean, waiter_id: session.waiter_id, status: "open", created_at: now() });
  await notify(g.restaurant.id, await whoToNotify(g.restaurant.id, session), {
    title: type === "bill" ? `Mesa ${g.table.label} pediu a conta` : `Mesa ${g.table.label} está chamando`,
    body: type === "bill" ? (clean ? `Vai pagar com ${clean}` : "Leve a conta até a mesa") : "Toque para ver",
    tag: `chamado-${g.table.id}-${type}`,
  });
  return { already: false };
}

export type GuestState = {
  table: string;
  session_id: string | null;
  items: { id: string; name: string; qty: number; notes: string; status: ItemStatus; tab: string; unit_price_cents: number; at: string }[];
  subtotal_cents: number;
  service_fee_pct: number;
  calls: { waiter: boolean; bill: boolean };
  /** lo que ya se pagó y lo que falta (con servicio) */
  paid_cents: number;
  due_cents: number;
  /** false: el equipo todavía no abrió la mesa */
  can_order: boolean;
  /** Pix copia e cola: todo lo que falta y cada comanda */
  pix: { all: string; tabs: Record<string, string> } | null;
};

/**
 * La cuenta de una mesa. Un pago sin servicio cubre consumo sin sumar el 10%, así que quien no lo paga
 * no deja la mesa debiendo; el servicio se calcula solo sobre el consumo que falta pagar.
 */
function billOf(items: Pick<OrderItem, "status" | "qty" | "unit_price_cents">[], payments: Pick<Payment, "amount_cents" | "service_fee_cents">[], pct: number) {
  const subtotal = items.filter((i) => i.status !== "canceled").reduce((t, i) => t + i.qty * i.unit_price_cents, 0);
  const paid = payments.reduce((t, p) => t + p.amount_cents, 0);
  const feePaid = payments.reduce((t, p) => t + p.service_fee_cents, 0);
  /** consumo sin pagar */
  const left = Math.max(0, subtotal - (paid - feePaid));
  const feeLeft = Math.round((left * pct) / 100);
  return { subtotal, paid, fee: feePaid + feeLeft, left, due: left + feeLeft, total: paid + left + feeLeft };
}

/** lo que la mesa pidió hasta ahora y en qué estado está (para la pantalla del cliente) */
export async function guestState(g: GuestCtx): Promise<GuestState> {
  const [session] = await store.list<TableSession>("table_sessions", { match: { restaurant_id: g.restaurant.id, table_id: g.table.id, status: "open" } });
  const base = { table: g.table.label, service_fee_pct: g.restaurant.service_fee_pct ?? 10 };
  if (!session) return { ...base, session_id: null, items: [], subtotal_cents: 0, calls: { waiter: false, bill: false }, paid_cents: 0, due_cents: 0, can_order: !needsOpenTable(g.restaurant), pix: null };
  const [items, payments, tabs, calls] = await Promise.all([
    sessionItems(g.restaurant.id, [session.id]),
    store.list<Payment>("payments", { match: { restaurant_id: g.restaurant.id, session_id: session.id } }),
    store.list<Tab>("tabs", { match: { restaurant_id: g.restaurant.id, session_id: session.id } }),
    store.list<ServiceCall>("service_calls", { match: { restaurant_id: g.restaurant.id, session_id: session.id, status: "open" } }),
  ]);
  // si nadie del equipo tiene la app abierta, el celular del cliente también dispara el aviso a todos
  await escalate(g.restaurant.id, calls, [g.table]);
  const live = items.filter((i) => i.status !== "canceled");
  const bill = billOf(live, payments, base.service_fee_pct);
  const all = pixCode(g.restaurant, bill.due);
  const tabTotal = (id: string | null) => { const s = live.filter((i) => i.tab_id === id).reduce((t, i) => t + i.qty * i.unit_price_cents, 0); return Math.min(bill.due, s + Math.round((s * base.service_fee_pct) / 100)); };
  return {
    ...base,
    paid_cents: bill.paid, due_cents: bill.due, can_order: !needsOpenTable(g.restaurant) || session.guest_ok !== false,
    pix: all ? { all, tabs: Object.fromEntries(tabs.map((t) => [t.label, pixCode(g.restaurant, tabTotal(t.id)) ?? ""])) } : null,
    session_id: session.id,
    items: live.map((i) => ({ id: i.id, name: i.name, qty: i.qty, notes: [i.options, i.notes].filter(Boolean).join(" · "), status: i.status, tab: tabs.find((t) => t.id === i.tab_id)?.label ?? "", unit_price_cents: i.unit_price_cents, at: i.created_at })),
    subtotal_cents: live.reduce((t, i) => t + i.qty * i.unit_price_cents, 0),
    calls: { waiter: calls.some((c) => c.type === "waiter"), bill: calls.some((c) => c.type === "bill") },
  };
}

/* ============================== equipo: vistas en vivo ============================== */

/** si nadie atendió un llamado en unos minutos, avisa a todos los garçons de turno */
async function escalate(rid: string, calls: ServiceCall[], tables: DiningTable[]) {
  const late = calls.filter((c) => !c.escalated && c.created_at < minutesAgo(ESCALATE_MIN));
  for (const c of late) {
    await store.update("service_calls", { id: c.id }, { escalated: true });
    c.escalated = true;
    const label = tables.find((t) => t.id === c.table_id)?.label ?? "?";
    await notify(rid, await whoToNotify(rid, { waiter_id: null }, true), { title: `Mesa ${label} esperando há ${ESCALATE_MIN} min`, body: c.type === "bill" ? "Pediu a conta" : "Chamou o garçom", tag: `chamado-${c.table_id}-${c.type}` });
  }
}

export type TableState = "free" | "busy" | "ready" | "call" | "bill";
export type FloorTable = {
  id: string; label: string; sector_id: string | null; state: TableState;
  session_id: string | null; waiter_id: string | null; waiter: string; opened_at: string | null;
  total_cents: number; items: number; pending: number; ready: number; calls: { id: string; type: CallType; note: string; at: string; escalated: boolean }[];
  /** último pedido de la mesa: cuándo, quién (null = el cliente por el QR) y qué */
  last_order: { at: string; by: string | null; summary: string } | null;
};

async function floor(ctx: StaffCtx) {
  const rid = ctx.restaurant.id;
  const [tables, sectors, sessions, calls, members] = await Promise.all([tablesOf(rid), store.list<Sector>("sectors", { match: { restaurant_id: rid }, order: "position" }), openSessions(rid), sessionCalls(rid), listMembers(rid)]);
  await escalate(rid, calls, tables);
  const [items, orders] = sessions.length
    ? await Promise.all([sessionItems(rid, sessions.map((s) => s.id)), store.list<Order>("orders", { match: { restaurant_id: rid }, in: { session_id: sessions.map((s) => s.id) }, order: "created_at" })])
    : [[], []];
  const summaryOf = (orderId: string) => items.filter((i) => i.order_id === orderId && i.status !== "canceled").map((i) => `${i.qty}× ${i.name}`).join(", ");
  const out: FloorTable[] = tables.map((t) => {
    const s = sessions.find((x) => x.table_id === t.id);
    const its = s ? items.filter((i) => i.session_id === s.id && i.status !== "canceled") : [];
    const cs = s ? calls.filter((c) => c.session_id === s.id) : [];
    const ready = its.filter((i) => i.status === "ready").length;
    const state: TableState = !s ? "free" : cs.some((c) => c.type === "bill") ? "bill" : cs.length ? "call" : ready ? "ready" : "busy";
    return {
      id: t.id, label: t.label, sector_id: t.sector_id, state, session_id: s?.id ?? null, waiter_id: s?.waiter_id ?? null,
      waiter: memberName(members.find((m) => m.user_id === s?.waiter_id)), opened_at: s?.opened_at ?? null,
      total_cents: its.reduce((a, i) => a + i.qty * i.unit_price_cents, 0), items: its.length,
      pending: its.filter((i) => i.status === "queued" || i.status === "preparing").length, ready,
      calls: cs.map((c) => ({ id: c.id, type: c.type, note: c.note, at: c.created_at, escalated: c.escalated })),
      last_order: (() => { const o = s ? orders.filter((x) => x.session_id === s.id).at(-1) : undefined; return o ? { at: o.created_at, by: o.created_by, summary: summaryOf(o.id) } : null; })(),
    };
  });
  return { tables: out, sectors, sessions, items, calls, members, orders, summaryOf };
}

/** Salão (caixa / gerente): el mapa de mesas */
export async function salaoView(ctx: StaffCtx) {
  must(ctx, "owner", "manager", "cashier");
  const f = await floor(ctx);
  const { from } = businessRange(businessDay());
  const [closedToday, paidToday] = await Promise.all([
    store.list<TableSession>("table_sessions", { match: { restaurant_id: ctx.restaurant.id, status: "closed" }, gte: { closed_at: from } }),
    store.list<Payment>("payments", { match: { restaurant_id: ctx.restaurant.id }, gte: { created_at: from } }),
  ]);
  return {
    tables: f.tables, sectors: f.sectors,
    waiters: f.members.filter((m) => m.role === "waiter").map((m) => ({ id: m.user_id, name: memberName(m), on_shift: m.on_shift })),
    today: { closed: closedToday.length, revenue_cents: paidToday.reduce((t, p) => t + p.amount_cents, 0) },
  };
}

/** App del garçom: sus llamados, lo que está pronto para llevar y sus mesas */
export async function garcomView(ctx: StaffCtx) {
  must(ctx, ...FLOOR);
  const f = await floor(ctx);
  const boss = can(ctx, "owner", "manager", "cashier");
  const mine = (waiterId: string | null) => boss || !waiterId || waiterId === ctx.userId;
  const tableOf = (sid: string) => f.tables.find((t) => t.session_id === sid);
  const calls = f.calls
    .filter((c) => c.escalated || mine(f.sessions.find((s) => s.id === c.session_id)?.waiter_id ?? null))
    .map((c) => ({ id: c.id, type: c.type, note: c.note, at: c.created_at, escalated: c.escalated, table: tableOf(c.session_id)?.label ?? "?", table_id: c.table_id }));
  const ready = f.items
    .filter((i) => i.status === "ready" && mine(f.sessions.find((s) => s.id === i.session_id)?.waiter_id ?? null))
    .map((i) => ({ id: i.id, name: i.name, qty: i.qty, notes: [i.options, i.notes].filter(Boolean).join(" · "), at: i.ready_at ?? i.created_at, table: tableOf(i.session_id)?.label ?? "?", table_id: tableOf(i.session_id)?.id ?? "" }));
  const since20 = minutesAgo(20);
  const news = f.orders
    .filter((o) => o.created_at >= since20 && o.created_by !== ctx.userId && mine(f.sessions.find((s) => s.id === o.session_id)?.waiter_id ?? null))
    .map((o) => ({ id: o.id, at: o.created_at, by_customer: o.source === "customer", table: tableOf(o.session_id)?.label ?? "?", table_id: tableOf(o.session_id)?.id ?? "", summary: f.summaryOf(o.id) }))
    .filter((o) => o.summary)
    .reverse();
  const me = f.members.find((m) => m.user_id === ctx.userId);
  return {
    me: { id: ctx.userId, name: ctx.name, role: ctx.role, on_shift: me?.on_shift ?? false },
    calls, ready, news,
    tables: f.tables, sectors: f.sectors,
  };
}

export type KdsTicket = {
  order_id: string; table: string; tab: string; at: string; source: Order["source"];
  items: { id: string; name: string; qty: number; notes: string; options: string; status: ItemStatus; station_id: string | null }[];
};

/** Cozinha / bar: los pedidos por estación, del más viejo al más nuevo */
export async function cozinhaView(ctx: StaffCtx, stationId: string | null) {
  must(ctx, ...KITCHEN_VIEW);
  const rid = ctx.restaurant.id;
  const [stations, tables, sessions] = await Promise.all([store.list<Station>("stations", { match: { restaurant_id: rid }, order: "position" }), tablesOf(rid), openSessions(rid)]);
  const station = stations.find((s) => s.id === stationId) ?? null;
  const items = sessions.length ? await sessionItems(rid, sessions.map((s) => s.id)) : [];
  // los ítems de categorías sin estación van a la primera (o a "todas")
  const inStation = (i: OrderItem) => !station || i.station_id === station.id || (!i.station_id && station.id === stations[0]?.id);
  const visible = items.filter((i) => inStation(i) && (i.status === "queued" || i.status === "preparing" || (i.status === "ready" && (i.ready_at ?? "") > minutesAgo(10))));
  const [orders, tabs] = visible.length
    ? await Promise.all([
      store.list<Order>("orders", { match: { restaurant_id: rid }, in: { id: [...new Set(visible.map((i) => i.order_id))] } }),
      store.list<Tab>("tabs", { match: { restaurant_id: rid }, in: { id: [...new Set(visible.map((i) => i.tab_id).filter(Boolean))] as string[] } }),
    ])
    : [[], []];
  const tickets: KdsTicket[] = orders.map((o) => {
    const s = sessions.find((x) => x.id === o.session_id);
    return {
      order_id: o.id, at: o.created_at, source: o.source,
      table: tables.find((t) => t.id === s?.table_id)?.label ?? "?",
      tab: tabs.find((t) => t.id === o.tab_id)?.label ?? "",
      items: visible.filter((i) => i.order_id === o.id).map((i) => ({ id: i.id, name: i.name, qty: i.qty, notes: i.notes, options: i.options ?? "", status: i.status, station_id: i.station_id })),
    };
  }).sort((a, b) => a.at.localeCompare(b.at));
  return { stations: stations.map((s) => ({ id: s.id, name: s.name })), station: station?.id ?? null, tickets };
}

/** detalle de una mesa: comandas, ítems, pagos y totales (caixa y garçom) */
export async function tableDetail(ctx: StaffCtx, tableId: string) {
  must(ctx, ...FLOOR);
  const rid = ctx.restaurant.id;
  const [table] = await store.list<DiningTable>("dining_tables", { match: { restaurant_id: rid, id: tableId } });
  if (!table) fail("Mesa não encontrada.");
  const [session] = await store.list<TableSession>("table_sessions", { match: { restaurant_id: rid, table_id: tableId, status: "open" } });
  const members = await listMembers(rid);
  const fee = ctx.restaurant.service_fee_pct ?? 10;
  const r = ctx.restaurant;
  const pix = r.pix_key ? { pix_key: r.pix_key, pix_name: r.pix_name, pix_city: r.pix_city, name: r.name } : null;
  if (!session) return { restaurant: r.name, pix, table: { id: table.id, label: table.label }, session: null, tabs: [], payments: [], calls: [], totals: { subtotal: 0, fee: 0, total: 0, paid: 0, left: 0, due: 0 }, fee_pct: fee, waiters: members.filter((m) => m.role === "waiter").map((m) => ({ id: m.user_id, name: memberName(m) })) };
  const [items, tabs, payments, calls] = await Promise.all([
    sessionItems(rid, [session.id]),
    store.list<Tab>("tabs", { match: { restaurant_id: rid, session_id: session.id }, order: "created_at" }),
    store.list<Payment>("payments", { match: { restaurant_id: rid, session_id: session.id }, order: "created_at" }),
    store.list<ServiceCall>("service_calls", { match: { restaurant_id: rid, session_id: session.id, status: "open" } }),
  ]);
  const tabList = [...tabs, ...(items.some((i) => !i.tab_id) ? [{ id: "", label: "Mesa" } as Tab] : [])];
  return {
    restaurant: r.name, pix,
    table: { id: table.id, label: table.label },
    session: { guest_ok: session.guest_ok !== false, id: session.id, opened_at: session.opened_at, waiter_id: session.waiter_id, waiter: memberName(members.find((m) => m.user_id === session.waiter_id)) },
    tabs: tabList.map((t) => {
      const its = items.filter((i) => (i.tab_id ?? "") === t.id);
      return { id: t.id, label: t.label, subtotal: its.filter((i) => i.status !== "canceled").reduce((a, i) => a + i.qty * i.unit_price_cents, 0), items: its.map((i) => ({ id: i.id, name: i.name, qty: i.qty, notes: i.notes, options: i.options ?? "", status: i.status, unit_price_cents: i.unit_price_cents, at: i.created_at })) };
    }).filter((t) => t.items.length),
    payments: payments.map((p) => ({ id: p.id, method: p.method, amount_cents: p.amount_cents, service_fee_cents: p.service_fee_cents, at: p.created_at })),
    calls: calls.map((c) => ({ id: c.id, type: c.type, note: c.note, at: c.created_at })),
    totals: billOf(items, payments, fee),
    fee_pct: fee,
    waiters: members.filter((m) => m.role === "waiter").map((m) => ({ id: m.user_id, name: memberName(m) })),
  };
}

/* ============================== equipo: acciones ============================== */

/** un plato cancelado no vuelve a la cuenta y uno entregado no vuelve a la cocina */

/** cocina: queued → preparing → ready (y deshacer). salón: ready → delivered. cancelar: según rol. */
export async function setItemStatus(ctx: StaffCtx, itemIds: string[], status: ItemStatus) {
  const rid = ctx.restaurant.id;
  const readyNow: OrderItem[] = [];
  const items = itemIds.length ? await store.list<OrderItem>("order_items", { match: { restaurant_id: rid }, in: { id: itemIds.slice(0, 50) } }) : [];
  if (!items.length) fail("Item não encontrado.");
  for (const item of items) {
    if (item.status === status) continue;
    if (item.status === "canceled") fail("Esse item foi cancelado. Lance de novo se o cliente quiser.");
    if (status === "preparing" || status === "ready" || (status === "queued" && item.status === "preparing")) {
      must(ctx, ...KITCHEN);
      if (item.status === "delivered") continue;
    } else if (status === "delivered") {
      must(ctx, ...FLOOR, "kitchen");
    } else if (status === "canceled") {
      must(ctx, ...FLOOR);
      if (ctx.role === "waiter" && item.status !== "queued") fail("A cozinha já começou esse item. Peça para o gerente cancelar.");
    } else fail("Status inválido.");
    const t = now();
    await store.update("order_items", { id: item.id, restaurant_id: rid }, {
      status,
      ...(status === "preparing" && !item.started_at ? { started_at: t } : {}),
      ...(status === "ready" ? { ready_at: t } : {}),
      ...(status === "delivered" ? { delivered_at: t } : {}),
    });
    if (status === "ready") readyNow.push(item);
  }
  // aviso al garçom: "Mesa 4: 2× Pizza pronto"
  for (const sid of new Set(readyNow.map((i) => i.session_id))) {
    const [s] = await store.list<TableSession>("table_sessions", { match: { id: sid } });
    if (!s) continue;
    const [t] = await store.list<DiningTable>("dining_tables", { match: { id: s.table_id } });
    const its = readyNow.filter((i) => i.session_id === sid);
    await notify(rid, await whoToNotify(rid, s), { title: `Mesa ${t?.label ?? ""} · pronto para levar`, body: its.map((i) => `${i.qty}× ${i.name}`).join(", ").slice(0, 180), tag: `pronto-${sid}` });
  }
}

export async function resolveCall(ctx: StaffCtx, callId: string) {
  must(ctx, ...FLOOR);
  const rid = ctx.restaurant.id;
  await store.update("service_calls", { id: callId, restaurant_id: rid }, { status: "done", resolved_at: now() });
  // alguien fue hasta la mesa: queda confirmada y ya puede pedir por el QR
  if (needsOpenTable(ctx.restaurant)) {
    const [c] = await store.list<ServiceCall>("service_calls", { match: { id: callId, restaurant_id: rid } });
    if (c) await store.update("table_sessions", { id: c.session_id, restaurant_id: rid }, { guest_ok: true });
  }
}

/** el equipo abre la mesa cuando llega gente (sin pedido todavía) */
export async function openTable(ctx: StaffCtx, tableId: string) {
  must(ctx, ...FLOOR);
  if (!isOpen(ctx.restaurant)) fail("Os pedidos estão pausados: o período de teste terminou. Fale com o dono do restaurante.");
  const [table] = await store.list<DiningTable>("dining_tables", { match: { restaurant_id: ctx.restaurant.id, id: tableId } });
  if (!table) fail("Mesa não encontrada.");
  const s = await openSession(ctx.restaurant, table, ctx.role === "waiter" ? ctx.userId : undefined);
  if (s.guest_ok === false) await store.update("table_sessions", { id: s.id, restaurant_id: ctx.restaurant.id }, { guest_ok: true });
}

export async function staffOrder(ctx: StaffCtx, tableId: string, tabLabel: string, lines: OrderLine[], ref: string | null = null) {
  must(ctx, ...FLOOR);
  if (!isOpen(ctx.restaurant)) fail("Os pedidos estão pausados: o período de teste terminou. Fale com o dono do restaurante.");
  const [table] = await store.list<DiningTable>("dining_tables", { match: { restaurant_id: ctx.restaurant.id, id: tableId } });
  if (!table) fail("Mesa não encontrada.");
  // si un garçom abre la mesa al lanzar el pedido, la mesa queda con él
  const { session } = await placeOrder(ctx.restaurant, table!, tabLabel, lines, "waiter", ctx.userId, ref, ctx.role === "waiter" ? ctx.userId : undefined);
  if (session.guest_ok === false) await store.update("table_sessions", { id: session.id, restaurant_id: ctx.restaurant.id }, { guest_ok: true });
}

export async function setOnShift(ctx: StaffCtx, on: boolean, userId = ctx.userId) {
  if (userId !== ctx.userId) must(ctx, ...ADMIN);
  await store.update("members", { restaurant_id: ctx.restaurant.id, user_id: userId }, { on_shift: on });
}

export async function assignWaiter(ctx: StaffCtx, sessionId: string, waiterId: string | null) {
  must(ctx, "owner", "manager", "cashier");
  if (waiterId && !(await listMembers(ctx.restaurant.id)).some((m) => m.user_id === waiterId && m.role === "waiter")) fail("Garçom inválido.");
  await store.update("table_sessions", { id: sessionId, restaurant_id: ctx.restaurant.id }, { waiter_id: waiterId });
  await store.update("service_calls", { session_id: sessionId, restaurant_id: ctx.restaurant.id, status: "open" }, { waiter_id: waiterId });
}

export async function addPayment(ctx: StaffCtx, sessionId: string, method: PayMethod, amountCents: number, withFee: boolean) {
  must(ctx, ...FLOOR);
  if (!["pix", "card", "cash"].includes(method)) fail("Forma de pagamento inválida.");
  const amount = Math.round(amountCents), rid = ctx.restaurant.id, pct = ctx.restaurant.service_fee_pct ?? 10;
  if (!(amount > 0 && amount <= 10_000_000)) fail("Valor inválido.");
  const [s] = await store.list<TableSession>("table_sessions", { match: { id: sessionId, restaurant_id: ctx.restaurant.id, status: "open" } });
  if (!s) fail("Essa mesa já foi fechada.");
  const [items, payments] = await Promise.all([sessionItems(rid, [sessionId]), store.list<Payment>("payments", { match: { restaurant_id: rid, session_id: sessionId } })]);
  const bill = billOf(items, payments, pct);
  const due = withFee ? bill.due : bill.left;
  if (!due) fail("Essa conta já está paga.");
  if (amount > due) fail(`O valor é maior do que falta pagar (R$ ${(due / 100).toFixed(2).replace(".", ",")}).`);
  // la parte de servicio del pago; el último se lleva el redondeo para que la cuenta cierre en cero
  const fee = !withFee ? 0 : amount === due ? due - bill.left : Math.round((amount * pct) / (100 + pct));
  await store.insert("payments", { restaurant_id: rid, session_id: sessionId, method, amount_cents: amount, service_fee_cents: fee, created_by: ctx.userId, created_at: now() });
}

export async function removePayment(ctx: StaffCtx, paymentId: string) {
  must(ctx, "owner", "manager", "cashier");
  await store.remove("payments", { id: paymentId, restaurant_id: ctx.restaurant.id });
}

/** fecha la mesa: libera la mesa y cierra los llamados pendientes */
export async function closeSession(ctx: StaffCtx, sessionId: string, force = false) {
  // cerrar la mesa es cosa del dueño, la encargada o la caja; el garçom no
  must(ctx, "owner", "manager", "cashier");
  const rid = ctx.restaurant.id;
  const [s] = await store.list<TableSession>("table_sessions", { match: { id: sessionId, restaurant_id: rid, status: "open" } });
  if (!s) return;
  if (!force) {
    const [items, payments] = await Promise.all([sessionItems(rid, [sessionId]), store.list<Payment>("payments", { match: { restaurant_id: rid, session_id: sessionId } })]);
    if (billOf(items, payments, 0).left > 0 || items.some((i) => i.status === "queued" || i.status === "preparing")) fail("Essa mesa ainda tem conta ou pedidos em aberto.");
  }
  await store.update("table_sessions", { id: sessionId, restaurant_id: rid }, { status: "closed", closed_at: now() });
  await store.update("service_calls", { session_id: sessionId, restaurant_id: rid, status: "open" }, { status: "done", resolved_at: now() });
}

/** caja de un día (de 5 h a 5 h): lo cobrado por forma de pago, ticket promedio y lo más vendido */
export async function salesOf(ctx: StaffCtx, dayInput?: string) {
  must(ctx, "owner", "manager", "cashier");
  const rid = ctx.restaurant.id;
  const today = businessDay();
  const day = dayInput && isDay(dayInput) && dayInput <= today ? dayInput : today;
  const { from, to } = businessRange(day);
  const [payments, closed, items, tables, members] = await Promise.all([
    store.list<Payment>("payments", { match: { restaurant_id: rid }, gte: { created_at: from }, lt: { created_at: to }, order: "created_at", desc: true }),
    store.list<TableSession>("table_sessions", { match: { restaurant_id: rid, status: "closed" }, gte: { closed_at: from }, lt: { closed_at: to } }),
    store.list<OrderItem>("order_items", { match: { restaurant_id: rid }, gte: { created_at: from }, lt: { created_at: to } }),
    store.list<DiningTable>("dining_tables", { match: { restaurant_id: rid } }),
    listMembers(rid),
  ]);
  const sids = [...new Set(payments.map((p) => p.session_id))];
  const sessions: TableSession[] = [];
  for (let i = 0; i < sids.length; i += 100) sessions.push(...await store.list<TableSession>("table_sessions", { match: { restaurant_id: rid }, in: { id: sids.slice(i, i + 100) } }));
  const sum = (m: PayMethod) => payments.filter((p) => p.method === m).reduce((t, p) => t + p.amount_cents, 0);
  const total = payments.reduce((t, p) => t + p.amount_cents, 0);
  const byName = new Map<string, { name: string; qty: number; cents: number }>();
  for (const i of items) {
    if (i.status === "canceled") continue;
    const x = byName.get(i.name) ?? { name: i.name, qty: 0, cents: 0 };
    x.qty += i.qty; x.cents += i.qty * i.unit_price_cents;
    byName.set(i.name, x);
  }
  const canceled = items.filter((i) => i.status === "canceled");
  return {
    restaurant: ctx.restaurant.name, day, today,
    total, by: { pix: sum("pix"), card: sum("card"), cash: sum("cash") },
    fee: payments.reduce((t, p) => t + p.service_fee_cents, 0),
    closed: closed.length, paid_tables: sids.length, ticket: sids.length ? Math.round(total / sids.length) : 0,
    canceled: { qty: canceled.reduce((t, i) => t + i.qty, 0), cents: canceled.reduce((t, i) => t + i.qty * i.unit_price_cents, 0) },
    top: [...byName.values()].sort((a, b) => b.qty - a.qty || b.cents - a.cents).slice(0, 10),
    payments: payments.map((p) => ({
      id: p.id, method: p.method, amount_cents: p.amount_cents, at: p.created_at,
      table: tables.find((t) => t.id === sessions.find((s) => s.id === p.session_id)?.table_id)?.label ?? "?",
      by: memberName(members.find((m) => m.user_id === p.created_by)),
    })),
  };
}

/** total cobrado en cada uno de los últimos días de caja (para la visión general) */
export async function salesByDay(ctx: StaffCtx, days = 7) {
  must(ctx, "owner", "manager");
  const first = addDays(businessDay(), 1 - days);
  const list = await store.list<Payment>("payments", { match: { restaurant_id: ctx.restaurant.id }, gte: { created_at: businessRange(first).from } });
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(first, i);
    return { day, cents: list.filter((p) => businessDay(p.created_at) === day).reduce((t, p) => t + p.amount_cents, 0) };
  });
}

export async function savePushSubscription(ctx: StaffCtx, sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }) {
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) fail("Inscrição inválida.");
  await store.insert<PushSub>("push_subscriptions", { restaurant_id: ctx.restaurant.id, user_id: ctx.userId, endpoint: sub.endpoint!, p256dh: sub.keys!.p256dh!, auth: sub.keys!.auth!, created_at: now() });
}

/* ============================== configuración (dono / gerente) ============================== */

export async function setupData(ctx: StaffCtx) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const [sectors, stations, tables, members, sw, categories, sessions] = await Promise.all([
    store.list<Sector>("sectors", { match: { restaurant_id: rid }, order: "position" }),
    store.list<Station>("stations", { match: { restaurant_id: rid }, order: "position" }),
    tablesOf(rid),
    listMembers(rid),
    store.list<SectorWaiter>("sector_waiters", { match: { restaurant_id: rid } }),
    store.list<Category>("categories", { match: { restaurant_id: rid }, order: "position" }),
    openSessions(rid),
  ]);
  return {
    sectors, stations,
    tables: tables.map((t) => ({ ...t, busy: sessions.some((s) => s.table_id === t.id) })),
    members: members.map((m) => ({ ...m, sectors: sw.filter((x) => x.user_id === m.user_id).map((x) => x.sector_id) })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, station_id: c.station_id ?? null })),
  };
}

const cleanName = (s: string, max = 40) => s.replace(/\s+/g, " ").trim().slice(0, max);

export async function addSector(ctx: StaffCtx, name: string) {
  must(ctx, ...ADMIN);
  const n = cleanName(name, 30) || fail("Escreva o nome da praça.");
  const list = await store.list<Sector>("sectors", { match: { restaurant_id: ctx.restaurant.id } });
  await store.insert("sectors", { restaurant_id: ctx.restaurant.id, name: n, position: list.length });
}
export async function renameSector(ctx: StaffCtx, id: string, name: string) {
  must(ctx, ...ADMIN);
  await store.update("sectors", { id, restaurant_id: ctx.restaurant.id }, { name: cleanName(name, 30) || fail("Escreva o nome da praça.") });
}
export async function deleteSector(ctx: StaffCtx, id: string) {
  must(ctx, ...ADMIN);
  await store.update("dining_tables", { restaurant_id: ctx.restaurant.id, sector_id: id }, { sector_id: null });
  await store.remove("sector_waiters", { restaurant_id: ctx.restaurant.id, sector_id: id });
  await store.remove("sectors", { id, restaurant_id: ctx.restaurant.id });
}

export const newToken = () => randomBytes(9).toString("base64url");

/** "1-12, 20, Balcão" → ["1",…,"12","20","Balcão"] */
export function parseLabels(input: string): string[] {
  const out: string[] = [];
  for (const part of input.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)) {
    const range = part.match(/^(\d{1,3})\s*(?:-|a|até)\s*(\d{1,3})$/i);
    if (range) {
      const [a, b] = [Number(range[1]), Number(range[2])].sort((x, y) => x - y);
      if (b - a > 199) fail("No máximo 200 mesas de uma vez.");
      for (let i = a; i <= b; i++) out.push(String(i));
    } else out.push(cleanName(part, 12));
  }
  return [...new Set(out)];
}

export async function addTables(ctx: StaffCtx, labelsInput: string, sectorId: string | null) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const labels = parseLabels(labelsInput);
  if (!labels.length) fail("Escreva os números das mesas. Ex.: 1-12");
  const existing = await tablesOf(rid);
  if (existing.length + labels.length > 300) fail("Limite de 300 mesas por restaurante.");
  if (sectorId && !(await store.list<Sector>("sectors", { match: { id: sectorId, restaurant_id: rid } })).length) fail("Praça inválida.");
  const fresh = labels.filter((l) => !existing.some((t) => t.label.toLowerCase() === l.toLowerCase()));
  if (!fresh.length) fail("Essas mesas já existem.");
  await store.insert("dining_tables", fresh.map((label, i) => ({ restaurant_id: rid, sector_id: sectorId, label, token: newToken(), position: existing.length + i })));
  return { added: fresh.length, skipped: labels.length - fresh.length };
}
export async function updateTable(ctx: StaffCtx, id: string, patch: { label?: string; sector_id?: string | null }) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const p: Record<string, unknown> = {};
  if (patch.label !== undefined) {
    const label = cleanName(patch.label, 12) || fail("A mesa precisa de um nome ou número.");
    if ((await tablesOf(rid)).some((t) => t.id !== id && t.label.toLowerCase() === label.toLowerCase())) fail("Já existe uma mesa com esse nome.");
    p.label = label;
  }
  if (patch.sector_id !== undefined) {
    if (patch.sector_id && !(await store.list<Sector>("sectors", { match: { id: patch.sector_id, restaurant_id: rid } })).length) fail("Praça inválida.");
    p.sector_id = patch.sector_id || null;
  }
  await store.update("dining_tables", { id, restaurant_id: rid }, p);
}
/** QR nuevo: el anterior deja de funcionar (si alguien se llevó el cartón, por ejemplo) */
export async function rotateTableToken(ctx: StaffCtx, id: string) {
  must(ctx, ...ADMIN);
  await store.update("dining_tables", { id, restaurant_id: ctx.restaurant.id }, { token: newToken() });
}
export async function deleteTable(ctx: StaffCtx, id: string) {
  must(ctx, ...ADMIN);
  if ((await store.list("table_sessions", { match: { restaurant_id: ctx.restaurant.id, table_id: id, status: "open" } })).length) fail("Essa mesa está aberta. Feche a conta antes de apagar.");
  await store.remove("dining_tables", { id, restaurant_id: ctx.restaurant.id });
}

export async function addStation(ctx: StaffCtx, name: string) {
  must(ctx, ...ADMIN);
  const n = cleanName(name, 30) || fail("Escreva o nome da tela.");
  const list = await store.list<Station>("stations", { match: { restaurant_id: ctx.restaurant.id } });
  await store.insert("stations", { restaurant_id: ctx.restaurant.id, name: n, position: list.length });
}
export async function renameStation(ctx: StaffCtx, id: string, name: string) {
  must(ctx, ...ADMIN);
  await store.update("stations", { id, restaurant_id: ctx.restaurant.id }, { name: cleanName(name, 30) || fail("Escreva o nome da tela.") });
}
export async function deleteStation(ctx: StaffCtx, id: string) {
  must(ctx, ...ADMIN);
  await store.update("categories", { restaurant_id: ctx.restaurant.id, station_id: id }, { station_id: null });
  await store.remove("stations", { id, restaurant_id: ctx.restaurant.id });
}
export async function setCategoryStation(ctx: StaffCtx, categoryId: string, stationId: string | null) {
  must(ctx, ...ADMIN);
  if (stationId && !(await store.list("stations", { match: { id: stationId, restaurant_id: ctx.restaurant.id } })).length) fail("Tela inválida.");
  await store.update("categories", { id: categoryId, restaurant_id: ctx.restaurant.id }, { station_id: stationId });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * Gerente: e-mail y contraseña. Garçom, cozinha y recepção: usuario + senha que pone el dueño o el encargado
 * (ver lib/staff-id.ts), así no hace falta que tengan e-mail.
 */
export async function addStaff(ctx: StaffCtx, input: { name: string; email?: string; password?: string; username?: string; pin?: string; role: Role; sectors: string[] }) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const name = cleanName(input.name, 40) || fail("Escreva o nome.");
  if (!["manager", "waiter", "kitchen", "cashier"].includes(input.role)) fail("Função inválida.");
  if (input.role === "manager" && ctx.role !== "owner") fail("Só o dono pode cadastrar gerentes.");
  let email: string, secret: string;
  if (input.role === "manager") {
    email = (input.email ?? "").trim().toLowerCase();
    if (!EMAIL.test(email)) fail("E-mail inválido.");
    secret = input.password ?? "";
    if (secret.length < 8) fail("A senha precisa de pelo menos 8 caracteres.");
  } else {
    const username = normUsername(input.username ?? "");
    if (!USERNAME_RE.test(username)) fail("O usuário precisa de 2 a 24 letras ou números (sem espaços).");
    secret = input.pin ?? "";
    if (secret.length < STAFF_PASSWORD_MIN) fail("A senha precisa de pelo menos 6 caracteres.");
    email = staffEmail(username);
  }
  const userId = await createStaffUser(email, secret).catch((e) => {
    // el usuario es único en todo Rango
    if (input.role !== "manager" && e instanceof OpsError) fail("Esse usuário já está em uso. Escolha outro.");
    throw e;
  });
  await store.insert("members", { restaurant_id: rid, user_id: userId, role: input.role, name, email, on_shift: false });
  await setStaffSectors(ctx, userId, input.sectors);
}
export async function updateStaff(ctx: StaffCtx, userId: string, patch: { name?: string; role?: Role; password?: string }) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const m = (await listMembers(rid)).find((x) => x.user_id === userId) ?? fail("Pessoa não encontrada.");
  if (m!.role === "owner") fail("Os dados do dono não se editam aqui.");
  if ((m!.role === "manager" || patch.role === "manager") && ctx.role !== "owner") fail("Só o dono pode mudar gerentes.");
  const p: Record<string, unknown> = {};
  if (patch.name !== undefined) p.name = cleanName(patch.name, 40) || fail("Escreva o nome.");
  if (patch.role !== undefined) {
    if (!["manager", "waiter", "kitchen", "cashier"].includes(patch.role)) fail("Função inválida.");
    p.role = patch.role;
  }
  if (Object.keys(p).length) await store.update("members", { restaurant_id: rid, user_id: userId }, p);
  if (patch.password) {
    if (staffUsername(m!.email)) { if (patch.password.length < STAFF_PASSWORD_MIN) fail("A senha precisa de pelo menos 6 caracteres."); }
    else if (patch.password.length < 8) fail("A senha precisa de pelo menos 8 caracteres.");
    await setStaffPassword(userId, patch.password);
  }
}
export async function setStaffSectors(ctx: StaffCtx, userId: string, sectorIds: string[]) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const valid = (await store.list<Sector>("sectors", { match: { restaurant_id: rid } })).map((s) => s.id);
  await store.remove("sector_waiters", { restaurant_id: rid, user_id: userId });
  const rows = [...new Set(sectorIds)].filter((id) => valid.includes(id)).map((sector_id) => ({ restaurant_id: rid, sector_id, user_id: userId }));
  if (rows.length) await store.insert("sector_waiters", rows);
}
export async function removeStaff(ctx: StaffCtx, userId: string) {
  must(ctx, ...ADMIN);
  const rid = ctx.restaurant.id;
  const m = (await listMembers(rid)).find((x) => x.user_id === userId);
  if (!m) return;
  if (m.role === "owner") fail("O dono não pode ser removido.");
  if (m.role === "manager" && ctx.role !== "owner") fail("Só o dono pode remover gerentes.");
  if (userId === ctx.userId) fail("Você não pode remover a si mesmo.");
  await store.update("table_sessions", { restaurant_id: rid, waiter_id: userId, status: "open" }, { waiter_id: null });
  await store.remove("sector_waiters", { restaurant_id: rid, user_id: userId });
  await store.remove("push_subscriptions", { restaurant_id: rid, user_id: userId });
  await store.remove("members", { restaurant_id: rid, user_id: userId });
  await deleteStaffUserIfOrphan(userId);
}

export async function saveGarcomSettings(ctx: StaffCtx, s: { assignment_mode?: string; service_fee_pct?: number; pix_key?: string; pix_name?: string; pix_city?: string; guest_orders?: string }) {
  must(ctx, ...ADMIN);
  const patch: Partial<Restaurant> = {};
  if (s.assignment_mode !== undefined) {
    if (s.assignment_mode !== "sector" && s.assignment_mode !== "rotation") fail("Modo inválido.");
    patch.assignment_mode = s.assignment_mode as Restaurant["assignment_mode"];
  }
  if (s.service_fee_pct !== undefined) {
    const pct = Math.round(Number(s.service_fee_pct));
    if (!(pct >= 0 && pct <= 20)) fail("A taxa de serviço vai de 0% a 20%.");
    patch.service_fee_pct = pct;
  }
  if (s.pix_key !== undefined) {
    const key = normPixKey(s.pix_key);
    if (key === null) fail("Essa chave Pix não parece válida. Use CPF, CNPJ, e-mail, celular com +55 ou chave aleatória.");
    patch.pix_key = key!;
    patch.pix_name = cleanName(s.pix_name ?? "", 25);
    patch.pix_city = cleanName(s.pix_city ?? "", 15);
  }
  if (s.guest_orders !== undefined) {
    if (s.guest_orders !== "always" && s.guest_orders !== "open_table") fail("Modo inválido.");
    patch.guest_orders = s.guest_orders as Restaurant["guest_orders"];
  }
  await db.updateRestaurant(ctx.restaurant.id, patch);
}
