import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, SUPABASE_URL } from "../env";
import { REMEMBER_COOKIE, rememberFrom, withRemember } from "../remember";
import { trialEndsFrom } from "../billing";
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

/** cliente con clave de servicio: solo para crear usuarios desde el superadmin */
function service() {
  if (!SUPABASE_SERVICE_KEY) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY para crear usuários");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export const supabaseRepo: Repo = {
  async getRestaurantBySlug(slug) {
    const db = await sb();
    return check(await db.from("restaurants").select("*").eq("slug", slug).maybeSingle()) as Restaurant | null;
  },
  async getPublicMenu(rid) {
    const db = await sb();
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
    check(await (await sb()).from("categories").insert({ restaurant_id: rid, name, position: list.length }));
  },
  async renameCategory(rid, id, name) {
    check(await (await sb()).from("categories").update({ name }).eq("id", id).eq("restaurant_id", rid));
  },
  async deleteCategory(rid, id) {
    check(await (await sb()).from("categories").delete().eq("id", id).eq("restaurant_id", rid));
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
    check(await (await sb()).from("products").insert({ ...input, restaurant_id: rid, position: list.length }));
  },
  async updateProduct(rid, id, input) {
    check(await (await sb()).from("products").update(input).eq("id", id).eq("restaurant_id", rid));
  },
  async deleteProduct(rid, id) {
    check(await (await sb()).from("products").delete().eq("id", id).eq("restaurant_id", rid));
  },
  async moveProduct(rid, id, dir) {
    const db = await sb();
    const all = await this.listProducts(rid);
    const p = all.find((x) => x.id === id);
    if (!p) return;
    const list = all.filter((x) => x.category_id === p.category_id);
    for (const [pid, pos] of swapPositions(list, id, dir)) check(await db.from("products").update({ position: pos }).eq("id", pid).eq("restaurant_id", rid));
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
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    const rows = check(await db.from("events").select("type, created_at").eq("restaurant_id", rid).gte("created_at", since).limit(50000)) as { type: string; created_at: string }[];
    const out = emptyDays(days);
    for (const r of rows) {
      const d = out.find((x) => x.day === r.created_at.slice(0, 10));
      if (d && r.type in d) (d as unknown as Record<string, number>)[r.type]++;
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
      const list = await admin.auth.admin.listUsers({ perPage: 1000 });
      userId = list.data.users.find((u) => u.email?.toLowerCase() === ownerEmail.toLowerCase())?.id;
    }
    if (!userId) throw new Error(created.error?.message ?? "Não foi possível criar o usuário");
    const r = check(await admin.from("restaurants").insert({ slug, name, initials: initialsOf(name), plan, theme, status: "trial", trial_ends_at: trialEndsFrom() }).select("id").single()) as { id: string };
    check(await admin.from("members").insert({ restaurant_id: r.id, user_id: userId, role: "owner", name: ownerName, email: ownerEmail }));
    check(await admin.from("categories").insert({ restaurant_id: r.id, name: "Cardápio", position: 0 }));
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
