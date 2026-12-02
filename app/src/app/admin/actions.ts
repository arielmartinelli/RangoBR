"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { trialEndsFrom } from "@/lib/billing";
import { db, THEMES, type ThemeId } from "@/lib/db";
import type { BillingUpdate } from "@/lib/db/types";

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

/**
 * Plan y prueba de un restaurante (botones de la lista del superadmin).
 *  activate: plan pago al día · extend: 14 días más de prueba desde hoy o desde el fin actual
 *  pause: sin pagar (QR y pedidos pausados) · plan_cardapio / plan_garcom: cambia el plan
 */
export async function setBilling(f: FormData): Promise<void> {
  await requireAdmin();
  const id = String(f.get("id") ?? "");
  const op = String(f.get("op") ?? "");
  const r = (await db.listAllRestaurants()).find((x) => x.id === id);
  if (!r) return;
  let patch: BillingUpdate | null = null;
  if (op === "activate") patch = { status: "active", trial_ends_at: null };
  else if (op === "extend") {
    const from = r.status === "trial" && r.trial_ends_at && new Date(r.trial_ends_at) > new Date() ? new Date(r.trial_ends_at) : new Date();
    patch = { status: "trial", trial_ends_at: trialEndsFrom(from) };
  } else if (op === "pause") patch = { status: "past_due" };
  else if (op === "plan_cardapio") patch = { plan: "cardapio" };
  else if (op === "plan_garcom") patch = { plan: "garcom" };
  if (!patch) return;
  await db.updateBilling(id, patch);
  revalidatePath("/admin");
}
