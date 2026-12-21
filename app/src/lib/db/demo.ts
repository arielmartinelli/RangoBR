import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { SESSION_SECRET } from "../env";
import { REMEMBER_COOKIE, withRemember } from "../remember";
import { isOpen, trialEndsFrom } from "../billing";
import { emptyDays, initialsOf, swapPositions, type Repo } from "./repo";
import { demoSeed } from "./seed";
import { brDay } from "../time";
import type { DemoDB, SessionUser } from "./types";

/**
 * Modo demo: base de datos en un archivo JSON (.data/demo-db.json) y sesión en una cookie firmada.
 * Sirve para desarrollar y mostrar la app sin Supabase. No usar en producción.
 */
/** En Vercel el disco es de solo lectura salvo /tmp (que se borra cada tanto): el demo se reinicia solo. */
const ON_VERCEL = Boolean(process.env.VERCEL);
const FILE = ON_VERCEL ? path.join("/tmp", "rango-demo-db.json") : path.join(process.cwd(), ".data", "demo-db.json");
const COOKIE = "rango_demo_session";
let cache: DemoDB | null = null;
let cacheMtime = 0;
let writing: Promise<void> = Promise.resolve();

/** Next puede cargar este módulo varias veces (páginas, rutas de API), así que se relee el archivo si cambió. */
export async function load(): Promise<DemoDB> {
  try {
    const { mtimeMs } = await fs.stat(FILE);
    if (!cache || mtimeMs !== cacheMtime) {
      cache = JSON.parse(await fs.readFile(FILE, "utf8")) as DemoDB;
      cacheMtime = mtimeMs;
    }
  } catch {
    if (!cache) cache = demoSeed();
    await save();
  }
  return cache!;
}
export async function save() {
  const data = JSON.stringify(cache, null, 2);
  writing = writing.then(async () => {
    try {
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      await fs.writeFile(FILE, data);
      cacheMtime = (await fs.stat(FILE)).mtimeMs;
    } catch (e) {
      // sin disco escribible el demo sigue funcionando en memoria
      console.warn("[rango demo] no se pudo guardar", e);
    }
  });
  await writing;
}

const sign = (v: string) => createHmac("sha256", SESSION_SECRET).update(v).digest("base64url");
function verify(token: string | undefined): string | null {
  if (!token) return null;
  const [v, s] = token.split(".");
  if (!v || !s) return null;
  const a = Buffer.from(sign(v)), b = Buffer.from(s);
  return a.length === b.length && timingSafeEqual(a, b) ? Buffer.from(v, "base64url").toString() : null;
}

const now = () => new Date().toISOString();

export const demoRepo: Repo = {
  async getRestaurantBySlug(slug) {
    return (await load()).restaurants.find((r) => r.slug === slug) ?? null;
  },
  async getPublicMenu(rid) {
    const db = await load();
    return {
      categories: db.categories.filter((c) => c.restaurant_id === rid).sort((a, b) => a.position - b.position),
      products: db.products.filter((p) => p.restaurant_id === rid && p.available).sort((a, b) => a.position - b.position),
    };
  },
  async trackEvent(slug, type) {
    const db = await load();
    const r = db.restaurants.find((x) => x.slug === slug);
    if (!r || !isOpen(r)) return;
    const day = brDay();
    let row = db.events.find((e) => e.restaurant_id === r.id && e.day === day);
    if (!row) { row = { restaurant_id: r.id, day, scan: 0, review_click: 0, wifi_copy: 0, menu_open: 0 }; db.events.push(row); }
    row[type]++;
    await save();
  },

  async signIn(email, password, remember = true) {
    const db = await load();
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
    if (!u) return null;
    const v = Buffer.from(u.id).toString("base64url");
    const store = await cookies();
    store.set(COOKIE, `${v}.${sign(v)}`, withRemember({ httpOnly: true, sameSite: "lax" as const, path: "/" }, remember));
    store.set(REMEMBER_COOKIE, remember ? "1" : "0", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return { id: u.id, email: u.email, platformAdmin: u.platform_admin };
  },
  async signOut() {
    (await cookies()).delete(COOKIE);
  },
  async currentUser(): Promise<SessionUser | null> {
    const id = verify((await cookies()).get(COOKIE)?.value);
    if (!id) return null;
    const u = (await load()).users.find((x) => x.id === id);
    return u ? { id: u.id, email: u.email, platformAdmin: u.platform_admin } : null;
  },
  async restaurantsForUser(user) {
    const db = await load();
    if (user.platformAdmin) return db.restaurants;
    const ids = db.members.filter((m) => m.user_id === user.id).map((m) => m.restaurant_id);
    return db.restaurants.filter((r) => ids.includes(r.id));
  },

  async updateRestaurant(id, patch) {
    const db = await load();
    const r = db.restaurants.find((x) => x.id === id);
    if (!r) return;
    Object.assign(r, patch, { updated_at: now() });
    await save();
  },
  async listCategories(rid) {
    return (await load()).categories.filter((c) => c.restaurant_id === rid).sort((a, b) => a.position - b.position);
  },
  async createCategory(rid, name) {
    const db = await load();
    const max = Math.max(-1, ...db.categories.filter((c) => c.restaurant_id === rid).map((c) => c.position));
    db.categories.push({ id: randomUUID(), restaurant_id: rid, name, position: max + 1 });
    await save();
  },
  async renameCategory(rid, id, name) {
    const db = await load();
    const c = db.categories.find((x) => x.id === id && x.restaurant_id === rid);
    if (c) { c.name = name; await save(); }
  },
  async deleteCategory(rid, id) {
    const db = await load();
    db.categories = db.categories.filter((x) => !(x.id === id && x.restaurant_id === rid));
    db.products = db.products.filter((p) => p.category_id !== id);
    await save();
  },
  async moveCategory(rid, id, dir) {
    const db = await load();
    const list = db.categories.filter((c) => c.restaurant_id === rid);
    for (const [cid, pos] of swapPositions(list, id, dir)) list.find((c) => c.id === cid)!.position = pos;
    await save();
  },
  async listProducts(rid) {
    return (await load()).products.filter((p) => p.restaurant_id === rid).sort((a, b) => a.position - b.position);
  },
  async createProduct(rid, input) {
    const db = await load();
    if (!db.categories.some((c) => c.id === input.category_id && c.restaurant_id === rid)) throw new Error("Categoria inválida");
    const max = Math.max(-1, ...db.products.filter((p) => p.restaurant_id === rid).map((p) => p.position));
    db.products.push({ ...input, id: randomUUID(), restaurant_id: rid, position: max + 1, created_at: now(), updated_at: now() });
    await save();
  },
  async updateProduct(rid, id, input) {
    const db = await load();
    const p = db.products.find((x) => x.id === id && x.restaurant_id === rid);
    if (!p) return;
    if (input.category_id && !db.categories.some((c) => c.id === input.category_id && c.restaurant_id === rid)) throw new Error("Categoria inválida");
    Object.assign(p, input, { updated_at: now() });
    await save();
  },
  async deleteProduct(rid, id) {
    const db = await load();
    db.products = db.products.filter((x) => !(x.id === id && x.restaurant_id === rid));
    await save();
  },
  async moveProduct(rid, id, dir) {
    const db = await load();
    const p = db.products.find((x) => x.id === id && x.restaurant_id === rid);
    if (!p) return;
    const list = db.products.filter((x) => x.restaurant_id === rid && x.category_id === p.category_id);
    for (const [pid, pos] of swapPositions(list, id, dir)) list.find((x) => x.id === pid)!.position = pos;
    await save();
  },
  async sortProducts(rid, ids) {
    const db = await load();
    const list = db.products.filter((x) => x.restaurant_id === rid && ids.includes(x.id));
    const slots = list.map((x) => x.position).sort((a, b) => a - b);
    ids.filter((id) => list.some((x) => x.id === id)).forEach((id, i) => { list.find((x) => x.id === id)!.position = slots[i]; });
    await save();
  },
  async uploadPhoto(rid, file) {
    // en demo las fotos van a public/uploads (en producción van a Supabase Storage)
    if (ON_VERCEL) throw new Error("No modo demo publicado não dá para subir fotos. Conecte o Supabase para ativar.");
    const ext = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
    const name = `${rid.slice(0, 8)}-${randomUUID().slice(0, 8)}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
    return `/uploads/${name}`;
  },
  async stats(rid, days) {
    const db = await load();
    return emptyDays(days).map((d) => {
      const row = db.events.find((e) => e.restaurant_id === rid && e.day === d.day);
      return row ? { day: d.day, scan: row.scan, review_click: row.review_click, wifi_copy: row.wifi_copy, menu_open: row.menu_open } : d;
    });
  },

  async listAllRestaurants() {
    return [...(await load()).restaurants].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async createRestaurant({ slug, name, ownerEmail, ownerName, plan, theme }) {
    const db = await load();
    if (db.restaurants.some((r) => r.slug === slug)) throw new Error("Esse endereço já está em uso");
    const id = randomUUID();
    db.restaurants.push({
      id, slug, name, initials: initialsOf(name), tagline: "", theme, plan, status: "trial", trial_ends_at: trialEndsFrom(),
      review_url: "", instagram: "", wifi_ssid: "", wifi_password: "", logo_url: "", service_fee_pct: 10, assignment_mode: "rotation", created_at: now(), updated_at: now(),
    });
    let user = db.users.find((u) => u.email.toLowerCase() === ownerEmail.toLowerCase());
    const ownerIsNew = !user;
    // contraseña aleatoria que nadie conoce: el dueño crea la suya con el link de invitación
    if (!user) { user = { id: randomUUID(), email: ownerEmail, password: randomUUID(), platform_admin: false }; db.users.push(user); }
    db.members.push({ restaurant_id: id, user_id: user.id, role: "owner", name: ownerName, email: ownerEmail, on_shift: false, last_assigned_at: null });
    const cid = randomUUID();
    db.categories.push({ id: cid, restaurant_id: id, name: "Cardápio", position: 0 });
    await save();
    return { restaurantId: id, ownerId: user.id, ownerIsNew };
  },
  async updateBilling(id, patch) {
    const db = await load();
    const r = db.restaurants.find((x) => x.id === id);
    if (!r) return;
    Object.assign(r, patch, { updated_at: now() });
    await save();
  },
  async adminUpdateRestaurant(id, patch) {
    const db = await load();
    const r = db.restaurants.find((x) => x.id === id);
    if (!r) throw new Error("Restaurante não encontrado.");
    if (patch.slug && db.restaurants.some((x) => x.slug === patch.slug && x.id !== id)) throw new Error("Esse endereço já está em uso");
    Object.assign(r, patch, { updated_at: now() });
    await save();
  },
  async deleteRestaurant(id) {
    const db = await load();
    // todas las tablas que cuelgan del restaurante (igual que el "on delete cascade" de Supabase)
    const tables = db as unknown as Record<string, unknown>;
    for (const [key, rows] of Object.entries(tables)) {
      if (!Array.isArray(rows)) continue;
      tables[key] = key === "restaurants"
        ? rows.filter((x: { id?: string }) => x.id !== id)
        : rows.filter((x: { restaurant_id?: string }) => x.restaurant_id !== id);
    }
    await save();
  },
};
