"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAccessLink } from "@/lib/access";
import { EMAIL_ENABLED, sendInviteEmail } from "@/lib/email";
import { listMembers } from "@/lib/ops/service";
import { requireAdmin } from "@/lib/auth";
import { trialEndsFrom } from "@/lib/billing";
import { db, THEMES, type ThemeId } from "@/lib/db";
import { initialsOf } from "@/lib/db/repo";
import type { BillingUpdate } from "@/lib/db/types";

/** rutas del propio Rango: un restaurante no puede usarlas como dirección */
const RESERVED = ["acesso", "admin", "painel", "garcom", "cozinha", "api", "icons", "themes", "demo"];

export type AdminState = { ok?: string; error?: string; at?: number; link?: string; emailed?: boolean; restaurant?: string; owner?: string; ownerName?: string; existing?: boolean };

const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

export async function createRestaurant(_prev: AdminState, f: FormData): Promise<AdminState> {
  await requireAdmin();
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const slug = slugify(String(f.get("slug") ?? "") || name);
  const ownerEmail = String(f.get("email") ?? "").trim().toLowerCase();
  const ownerName = String(f.get("owner") ?? "").trim().slice(0, 40);
  const plan = String(f.get("plan") ?? "cardapio") === "garcom" ? "garcom" : "cardapio";
  const theme = String(f.get("theme") ?? "boteco") as ThemeId;
  if (!name) return { error: "Falta o nome.", at: Date.now() };
  if (RESERVED.includes(slug)) return { error: "Esse endereço é reservado. Escolha outro.", at: Date.now() };
  if (slug.length < 3) return { error: "O endereço precisa ter pelo menos 3 letras.", at: Date.now() };
  if (!/^\S+@\S+\.\S+$/.test(ownerEmail)) return { error: "E-mail do dono inválido.", at: Date.now() };
  if (!THEMES.includes(theme)) return { error: "Tema inválido.", at: Date.now() };
  let created: Awaited<ReturnType<typeof db.createRestaurant>>;
  try {
    created = await db.createRestaurant({ slug, name, ownerEmail, ownerName, plan, theme });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível criar.", at: Date.now() };
  }
  revalidatePath("/admin");
  // dueño nuevo: link para que cree su contraseña (por e-mail si Resend está configurado; siempre se puede copiar)
  if (!created.ownerIsNew) return { ok: `Criado: /${slug}`, restaurant: name, owner: ownerEmail, existing: true, at: Date.now() };
  const link = await createAccessLink(created.ownerId, "invite");
  const emailed = EMAIL_ENABLED ? await sendInviteEmail(ownerEmail, name, link) : false;
  return { ok: `Criado: /${slug}`, link, emailed, restaurant: name, owner: ownerEmail, ownerName, at: Date.now() };
}

/** link de acceso nuevo para el dueño (por si perdió la invitación o se olvidó la contraseña) */
export async function ownerAccessLink(restaurantId: string): Promise<AdminState> {
  await requireAdmin();
  const r = (await db.listAllRestaurants()).find((x) => x.id === restaurantId);
  if (!r) return { error: "Restaurante não encontrado.", at: Date.now() };
  const owner = (await listMembers(r.id)).find((m) => m.role === "owner");
  if (!owner) return { error: "Esse restaurante não tem dono cadastrado.", at: Date.now() };
  const link = await createAccessLink(owner.user_id, "invite");
  return { link, restaurant: r.name, owner: owner.email || "", ownerName: owner.name || "", at: Date.now() };
}

/**
 * Plan y prueba de un restaurante (botones de la lista del superadmin).
 *  activate: plan pago al día · extend: 7 días más de prueba desde hoy o desde el fin actual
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

const STATUSES = ["trial", "active", "past_due", "canceled"] as const;

/** guarda la ficha completa del restaurante (página Editar del superadmin) */
export async function saveRestaurant(_prev: AdminState, f: FormData): Promise<AdminState> {
  await requireAdmin();
  const id = String(f.get("id") ?? "");
  const r = (await db.listAllRestaurants()).find((x) => x.id === id);
  if (!r) return { error: "Restaurante não encontrado.", at: Date.now() };
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const slug = slugify(String(f.get("slug") ?? ""));
  const initials = String(f.get("initials") ?? "").trim().slice(0, 3).toUpperCase();
  const tagline = String(f.get("tagline") ?? "").trim().slice(0, 120);
  const theme = String(f.get("theme") ?? "") as ThemeId;
  const plan = String(f.get("plan") ?? "") === "garcom" ? "garcom" : "cardapio";
  const status = String(f.get("status") ?? "") as (typeof STATUSES)[number];
  const until = String(f.get("trial_until") ?? "");
  if (!name) return { error: "Falta o nome.", at: Date.now() };
  if (slug.length < 3) return { error: "O endereço precisa ter pelo menos 3 letras.", at: Date.now() };
  if (RESERVED.includes(slug)) return { error: "Esse endereço é reservado. Escolha outro.", at: Date.now() };
  if (!THEMES.includes(theme)) return { error: "Tema inválido.", at: Date.now() };
  if (!STATUSES.includes(status)) return { error: "Estado inválido.", at: Date.now() };
  let trial_ends_at = r.trial_ends_at;
  if (status === "trial") {
    // fin del día elegido (hora de Brasil); sin fecha, 7 días desde hoy
    trial_ends_at = /^\d{4}-\d{2}-\d{2}$/.test(until) ? new Date(`${until}T23:59:59-03:00`).toISOString() : trialEndsFrom();
  } else if (status === "active") trial_ends_at = null;
  try {
    await db.adminUpdateRestaurant(id, { name, slug, initials: initials || initialsOf(name), tagline, theme, plan, status, trial_ends_at });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível salvar.", at: Date.now() };
  }
  revalidatePath("/admin", "layout");
  revalidatePath(`/${r.slug}`);
  if (slug !== r.slug) revalidatePath(`/${slug}`);
  return { ok: "Alterações salvas.", at: Date.now() };
}

/** borra el restaurante: hay que escribir su dirección para confirmar */
export async function removeRestaurant(_prev: AdminState, f: FormData): Promise<AdminState> {
  await requireAdmin();
  const id = String(f.get("id") ?? "");
  const r = (await db.listAllRestaurants()).find((x) => x.id === id);
  if (!r) return { error: "Restaurante não encontrado.", at: Date.now() };
  if (String(f.get("confirm") ?? "").trim().toLowerCase().replace(/^\//, "") !== r.slug) return { error: "Digite o endereço exatamente como aparece para confirmar.", at: Date.now() };
  try {
    await db.deleteRestaurant(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível apagar.", at: Date.now() };
  }
  revalidatePath("/admin", "layout");
  revalidatePath(`/${r.slug}`);
  redirect(`/admin?apagado=${encodeURIComponent(r.name)}`);
}
