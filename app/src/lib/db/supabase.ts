import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, SUPABASE_URL } from "../env";
import { REMEMBER_COOKIE, rememberFrom, withRemember } from "../remember";
import { trialEndsFrom } from "../billing";
import { brDayStart } from "../time";
import { emptyDays, initialsOf, swapPositions, type Repo } from "./repo";
import type { Category, Product, Restaurant, SessionUser } from "./types";

/** cliente con la sesión de quien navega (las políticas RLS deciden qué puede ver y tocar) */
async function sb(rememberOverride?: boolean) {
  const store = await cookies();
  const remember = rememberOverride ?? rememberFrom(store.get(REMEMBER_COOKIE)?.value);
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, withRemember(options, remember))); } catch { /* en Server Components no se pueden escribir cookies: lo hace proxy.ts */ }
      },
    },
  });
}

/** cliente con clave de servicio: crear usuarios desde el superadmin y armar la página pública (ver publicDb) */
function service() {
  if (!SUPABASE_SERVICE_KEY) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY para crear usuários");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
}

/**
 * Lectura de la página pública. El público no puede leer las tablas con la clave pública (ahí está la clave
 * del Wi-Fi de cada local, ver supabase/fase5-cerrar-lectura.sql): las lee el servidor, solo del local pedido.
 */
const publicDb = async () => (SUPABASE_SERVICE_KEY ? service() : await sb());

/** borra fotos del bucket que ya no usa nadie; si falla no pasa nada (queda un archivo de más) */
async function dropPhotos(rid: string, urls: (string | undefined)[]) {
  const keys = urls.map((u) => u?.split("/object/public/menu/")[1]).filter((k): k is string => Boolean(k?.startsWith(`${rid}/`)));
  if (!keys.length) return;
  try { await (await sb()).storage.from("menu").remove(keys); } catch { /* queda el archivo */ }
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export const supabaseRepo: Repo = {
  async getRestaurantBySlug(slug) {
    const db = await publicDb();
    return check(await db.from("restaurants").select("*").eq("slug", slug).maybeSingle()) as Restaurant | null;
  },
  async getPublicMenu(rid) {
    const db = await publicDb();
    const [c, p] = await Promise.all([
      db.from("categories").select("*").eq("restaurant_id", rid).order("position"),
      db.from("products").select("*").eq("restaurant_id", rid).eq("available", true).order("position"),
    ]);
    return { categories: check(c) as Category[], products: check(p) as Product[] };
  },
  async trackEvent(slug, type) {
    const db = await sb();
    await db.rpc("track_event", { p_slug: slug, p_type: type });
  },

  async signIn(email, password, remember = true) {
    (await cookies()).set(REMEMBER_COOKIE, remember ? "1" : "0", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    const db = await sb(remember);
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error || !data.user) return null;
    return this.currentUser();
  },
  async signOut() {
    await (await sb()).auth.signOut();
  },
  async currentUser(): Promise<SessionUser | null> {
    const db = await sb();
    const { data } = await db.auth.getUser();
    if (!data.user) return null;
    const { data: admin } = await db.from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
    return { id: data.user.id, email: data.user.email ?? "", platformAdmin: Boolean(admin) };
  },
  async restaurantsForUser(user) {
    const db = await sb();
    if (user.platformAdmin) return check(await db.from("restaurants").select("*").order("created_at", { ascending: false })) as Restaurant[];
    const rows = check(await db.from("members").select("restaurants(*)").eq("user_id", user.id)) as unknown as { restaurants: Restaurant }[];
    return rows.map((r) => r.restaurants).filter(Boolean);
  },

  async updateRestaurant(id, patch) {
    check(await (await sb()).from("restaurants").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
  },
  async listCategories(rid) {
    return check(await (await sb()).from("categories").select("*").eq("restaurant_id", rid).order("position")) as Category[];
  },
  async createCategory(rid, name) {
    const list = await this.listCategories(rid);
    check(await (await sb()).from("categories").insert({ restaurant_id: rid, name, position: Math.max(-1, ...list.map((c) => c.position)) + 1 }));
  },
  async renameCategory(rid, id, name) {
    check(await (await sb()).from("categories").update({ name }).eq("id", id).eq("restaurant_id", rid));
  },
  async deleteCategory(rid, id) {
    const photos = (await this.listProducts(rid)).filter((p) => p.category_id === id).map((p) => p.photo_url);
    check(await (await sb()).from("categories").delete().eq("id", id).eq("restaurant_id", rid));
    await dropPhotos(rid, photos);
  },
  async moveCategory(rid, id, dir) {
    const db = await sb();
    const list = await this.listCategories(rid);
    for (const [cid, pos] of swapPositions(list, id, dir)) check(await db.from("categories").update({ position: pos }).eq("id", cid).eq("restaurant_id", rid));
  },
  async listProducts(rid) {
    return check(await (await sb()).from("products").select("*").eq("restaurant_id", rid).order("position")) as Product[];
  },
  async createProduct(rid, input) {
    const list = await this.listProducts(rid);
    check(await (await sb()).from("products").insert({ ...input, restaurant_id: rid, position: Math.max(-1, ...list.map((p) => p.position)) + 1 }));
  },
  async updateProduct(rid, id, input) {
    const db = await sb();
    const old = input.photo_url === undefined ? null : (await db.from("products").select("photo_url").eq("id", id).eq("restaurant_id", rid).maybeSingle()).data as { photo_url: string } | null;
    check(await db.from("products").update(input).eq("id", id).eq("restaurant_id", rid));
    if (old && old.photo_url !== input.photo_url) await dropPhotos(rid, [old.photo_url]);
  },
  async deleteProduct(rid, id) {
    const db = await sb();
    const gone = check(await db.from("products").delete().eq("id", id).eq("restaurant_id", rid).select("photo_url")) as { photo_url: string }[];
    await dropPhotos(rid, gone.map((p) => p.photo_url));
  },
  async moveProduct(rid, id, dir) {
    const db = await sb();
    const all = await this.listProducts(rid);
    const p = all.find((x) => x.id === id);
    if (!p) return;
    const list = all.filter((x) => x.category_id === p.category_id);
    for (const [pid, pos] of swapPositions(list, id, dir)) check(await db.from("products").update({ position: pos }).eq("id", pid).eq("restaurant_id", rid));
  },
  async sortProducts(rid, ids) {
    const db = await sb();
    const list = (await this.listProducts(rid)).filter((p) => ids.includes(p.id));
    const slots = list.map((p) => p.position).sort((a, b) => a - b);
    const next = ids.filter((id) => list.some((p) => p.id === id));
    // si hubiera posiciones repetidas, se abren para que el orden quede fijo
    slots.forEach((_, i) => { if (i && slots[i] <= slots[i - 1]) slots[i] = slots[i - 1] + 1; });
    const res = await Promise.all(next.map((id, i) => db.from("products").update({ position: slots[i] }).eq("id", id).eq("restaurant_id", rid)));
    res.forEach(check);
  },
  async uploadPhoto(rid, file) {
    const db = await sb();
    const ext = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
    const key = `${rid}/${crypto.randomUUID()}.${ext}`;
    check(await db.storage.from("menu").upload(key, file, { contentType: file.type, upsert: false }));
    return db.storage.from("menu").getPublicUrl(key).data.publicUrl;
  },
  async stats(rid, days) {
    const db = await sb();
    const out = emptyDays(days);
    const rows = check(await db.rpc("event_stats", { p_restaurant: rid, p_since: brDayStart(out[0].day) })) as { day: string; type: string; total: number }[];
    for (const r of rows) {
      const d = out.find((x) => x.day === r.day);
      if (d && r.type in d) (d as unknown as Record<string, number>)[r.type] = Number(r.total);
    }
    return out;
  },

  async listAllRestaurants() {
    return check(await (await sb()).from("restaurants").select("*").order("created_at", { ascending: false })) as Restaurant[];
  },
  async createRestaurant({ slug, name, ownerEmail, ownerName, plan, theme }) {
    const admin = service();
    if ((await admin.from("restaurants").select("id").eq("slug", slug).maybeSingle()).data) throw new Error("Esse endereço já está em uso");
    // usuario dueño: si ya existe, se reutiliza. La contraseña es aleatoria: crea la suya con el link de invitación
    let userId: string | undefined;
    const created = await admin.auth.admin.createUser({ email: ownerEmail, password: randomBytes(24).toString("base64url"), email_confirm: true });
    const ownerIsNew = Boolean(created.data.user);
    if (created.data.user) userId = created.data.user.id;
    else {
      for (let page = 1; page <= 50 && !userId; page++) {
        const list = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        userId = list.data.users.find((u) => u.email?.toLowerCase() === ownerEmail.toLowerCase())?.id;
        if (list.data.users.length < 1000) break;
      }
    }
    if (!userId) throw new Error(created.error?.message ?? "Não foi possível criar o usuário");
    const r = check(await admin.from("restaurants").insert({ slug, name, initials: initialsOf(name), plan, theme, status: "trial", trial_ends_at: trialEndsFrom() }).select("id").single()) as { id: string };
    try {
      check(await admin.from("members").insert({ restaurant_id: r.id, user_id: userId, role: "owner", name: ownerName, email: ownerEmail }));
      check(await admin.from("categories").insert({ restaurant_id: r.id, name: "Cardápio", position: 0 }));
    } catch (e) {
      // que no quede un restaurante a medias ocupando la dirección
      await admin.from("restaurants").delete().eq("id", r.id);
      throw e;
    }
    return { restaurantId: r.id, ownerId: userId, ownerIsNew };
  },
  async adminUpdateRestaurant(id, patch) {
    // clave de servicio: solo se llama desde acciones que ya pasaron requireAdmin()
    const admin = service();
    if (patch.slug && (await admin.from("restaurants").select("id").eq("slug", patch.slug).neq("id", id).maybeSingle()).data) throw new Error("Esse endereço já está em uso");
    check(await admin.from("restaurants").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
  },
  async deleteRestaurant(id) {
    const admin = service();
    // fotos del menú (carpeta del restaurante en el bucket); si falla, igual se borra el restaurante
    try {
      const { data } = await admin.storage.from("menu").list(id, { limit: 1000 });
      if (data?.length) await admin.storage.from("menu").remove(data.map((f) => `${id}/${f.name}`));
    } catch { /* sin fotos */ }
    // el resto se va solo: todas las tablas tienen "on delete cascade"
    check(await admin.from("restaurants").delete().eq("id", id));
  },
  async updateBilling(id, patch) {
    // con la sesión del superadmin: RLS y el trigger restaurants_protect_billing lo permiten solo a él
    check(await (await sb()).from("restaurants").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
  },
};
