"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireRestaurant, RESTAURANT_COOKIE } from "@/lib/auth";
import { parseOptions, type OptionGroup } from "@/lib/options";
import { db, THEMES, type ThemeId } from "@/lib/db";

export type FormState = { ok?: boolean; error?: string; at?: number; values?: Record<string, string> };

const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const fail = (error: string, f?: FormData): FormState => ({ error, at: Date.now(), values: f ? Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string> : undefined });
const done = (): FormState => ({ ok: true, at: Date.now() });

async function refresh(slug: string) {
  revalidatePath("/painel", "layout");
  revalidatePath(`/${slug}`);
}

/* ---------------- restaurante ---------------- */
export async function selectRestaurant(id: string) {
  const { restaurants } = await requireRestaurant(["owner", "manager", "cashier"]);
  if (!restaurants.some((r) => r.id === id)) return;
  (await cookies()).set(RESTAURANT_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/painel", "layout");
}

export async function saveInfo(_prev: FormState, f: FormData): Promise<FormState> {
  const { restaurant } = await requireRestaurant();
  const name = str(f, "name", 80);
  const review_url = str(f, "review_url", 500);
  if (!name) return fail("O nome do restaurante é obrigatório.", f);
  if (review_url && !/^https:\/\/\S+$/.test(review_url)) return fail("O link de avaliação precisa começar com https://", f);
  await db.updateRestaurant(restaurant.id, {
    name,
    initials: str(f, "initials", 3).toUpperCase(),
    tagline: str(f, "tagline", 140),
    review_url,
    instagram: str(f, "instagram", 60),
    wifi_ssid: str(f, "wifi_ssid", 60),
    wifi_password: str(f, "wifi_password", 60),
  });
  await refresh(restaurant.slug);
  return done();
}

export async function setTheme(theme: ThemeId) {
  const { restaurant } = await requireRestaurant();
  if (!THEMES.includes(theme)) return;
  await db.updateRestaurant(restaurant.id, { theme });
  await refresh(restaurant.slug);
}

/* ---------------- categorías ---------------- */
export async function addCategory(_prev: FormState, f: FormData): Promise<FormState> {
  const { restaurant } = await requireRestaurant();
  const name = str(f, "name", 40);
  if (!name) return fail("Escreva o nome da categoria.");
  await db.createCategory(restaurant.id, name);
  await refresh(restaurant.slug);
  return done();
}
export async function renameCategory(id: string, name: string) {
  const { restaurant } = await requireRestaurant();
  const n = name.trim().slice(0, 40);
  if (n) await db.renameCategory(restaurant.id, id, n);
  await refresh(restaurant.slug);
}
export async function deleteCategory(id: string) {
  const { restaurant } = await requireRestaurant();
  await db.deleteCategory(restaurant.id, id);
  await refresh(restaurant.slug);
}
export async function moveCategory(id: string, dir: -1 | 1) {
  const { restaurant } = await requireRestaurant();
  await db.moveCategory(restaurant.id, id, dir);
  await refresh(restaurant.slug);
}

/* ---------------- productos ---------------- */
/** "58", "58,9", "58,90", "1.234,50" o "58.90" → centavos */
function parsePrice(raw: string): number | null {
  const t = raw.replace(/[R$\s]/g, "");
  if (!t) return null;
  const norm = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  const n = Number(norm);
  return Number.isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) : null;
}

export async function saveProduct(_prev: FormState, f: FormData): Promise<FormState> {
  const { restaurant } = await requireRestaurant();
  const id = str(f, "id", 64);
  const name = str(f, "name", 80);
  const price = parsePrice(str(f, "price", 20));
  const category_id = str(f, "category_id", 64);
  if (!name) return fail("Escreva o nome do item.", f);
  if (price === null) return fail("Preço inválido. Use por exemplo 39,90", f);
  if (!category_id) return fail("Escolha uma categoria.", f);

  let photo_url = str(f, "photo_url", 500);
  const file = f.get("photo");
  if (file instanceof File && file.size > 0) {
    if (!/^image\/(webp|jpeg|png)$/.test(file.type)) return fail("A foto precisa ser JPG, PNG ou WebP.", f);
    if (file.size > 3 * 1024 * 1024) return fail("A foto é muito pesada (máximo 3 MB).", f);
    try {
      photo_url = await db.uploadPhoto(restaurant.id, file);
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Não foi possível subir a foto.", f);
    }
  }
  if (f.get("remove_photo") === "1") photo_url = "";

  let options: OptionGroup[] = [];
  try { options = parseOptions(JSON.parse(String(f.get("options") || "[]"))); } catch { return fail("Não foi possível ler os adicionais.", f); }

  const input = {
    name, category_id, price_cents: price, photo_url,
    description: str(f, "description", 240),
    tag: str(f, "tag", 24),
    allergens: str(f, "allergens", 120),
    options,
    available: f.get("available") === "on",
  };
  try {
    if (id) await db.updateProduct(restaurant.id, id, input);
    else await db.createProduct(restaurant.id, input);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Não foi possível salvar.", f);
  }
  await refresh(restaurant.slug);
  return done();
}

export async function toggleProduct(id: string, available: boolean) {
  const { restaurant } = await requireRestaurant();
  await db.updateProduct(restaurant.id, id, { available });
  await refresh(restaurant.slug);
}
export async function deleteProduct(id: string) {
  const { restaurant } = await requireRestaurant();
  await db.deleteProduct(restaurant.id, id);
  await refresh(restaurant.slug);
}
export async function moveProduct(id: string, dir: -1 | 1) {
  const { restaurant } = await requireRestaurant();
  await db.moveProduct(restaurant.id, id, dir);
  await refresh(restaurant.slug);
}
export async function sortProducts(ids: string[]) {
  const { restaurant } = await requireRestaurant();
  if (!Array.isArray(ids) || ids.length > 500) return;
  await db.sortProducts(restaurant.id, ids.filter((x) => typeof x === "string"));
  await refresh(restaurant.slug);
}
