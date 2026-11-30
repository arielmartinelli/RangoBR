"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db, THEMES, type ThemeId } from "@/lib/db";

export type AdminState = { ok?: string; error?: string; at?: number };

const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

export async function createRestaurant(_prev: AdminState, f: FormData): Promise<AdminState> {
  await requireAdmin();
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const slug = slugify(String(f.get("slug") ?? "") || name);
  const ownerEmail = String(f.get("email") ?? "").trim().toLowerCase();
  const ownerPassword = String(f.get("password") ?? "");
  const theme = String(f.get("theme") ?? "boteco") as ThemeId;
  if (!name) return { error: "Falta o nome.", at: Date.now() };
  if (slug.length < 3) return { error: "O endereço precisa ter pelo menos 3 letras.", at: Date.now() };
  if (!/^\S+@\S+\.\S+$/.test(ownerEmail)) return { error: "E-mail do dono inválido.", at: Date.now() };
  if (ownerPassword.length < 8) return { error: "A senha inicial precisa ter pelo menos 8 caracteres.", at: Date.now() };
  if (!THEMES.includes(theme)) return { error: "Tema inválido.", at: Date.now() };
  try {
    await db.createRestaurant({ slug, name, ownerEmail, ownerPassword, plan: "cardapio", theme });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível criar.", at: Date.now() };
  }
  revalidatePath("/admin");
  return { ok: `Criado: /${slug}`, at: Date.now() };
}
