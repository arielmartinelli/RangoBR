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
import type { BillingUpdate, Restaurant } from "@/lib/db/types";
import { brDay } from "@/lib/time";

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

export type AccessOp = "trial_7" | "trial_30" | "activate" | "pause" | "resume" | "cancel";
export type AccessResult = { ok?: string; error?: string; status?: Restaurant["status"]; until?: string };

/**
 * Acceso de un restaurante (menú "⋯" del superadmin).
 *  trial_7 / trial_30: suma días de prueba desde hoy, o desde el fin actual si todavía no venció
 *  activate: plan pago al día · pause / cancel: QR y pedidos paran, no se borra nada
 *  resume: vuelve a como estaba antes de la pausa (en prueba si le quedaban días; si no tenía fecha, pagando)
 */
export async function setAccess(id: string, op: AccessOp): Promise<AccessResult> {
  await requireAdmin();
  const r = (await db.listAllRestaurants()).find((x) => x.id === id);
  if (!r) return { error: "Restaurante não encontrado." };
  const end = r.trial_ends_at ? new Date(r.trial_ends_at) : null, now = new Date(), left = end !== null && end > now;
  let patch: BillingUpdate, ok: string;
  switch (op) {
    case "trial_7": case "trial_30":
      patch = { status: "trial", trial_ends_at: new Date((left ? end : now).getTime() + (op === "trial_7" ? 7 : 30) * 86_400_000).toISOString() };
      ok = "{r}: teste até {d}."; break;
    case "activate": patch = { status: "active", trial_ends_at: null }; ok = "{r} está ativo, com plano pago."; break;
    case "pause": patch = { status: "past_due" }; ok = "{r} está pausado."; break;
    case "cancel": patch = { status: "canceled" }; ok = "{r} está cancelado."; break;
    case "resume":
      if (end && !left) return { error: "O teste já venceu. Renove o teste ou marque como pagando." };
      patch = { status: left ? "trial" : "active" }; ok = "{r} está no ar de novo."; break;
    default: return { error: "Ação inválida." };
  }
  await db.updateBilling(id, patch);
  revalidatePath("/admin", "layout");
  revalidatePath(`/${r.slug}`);
  const until = patch.trial_ends_at ?? (patch.status === "trial" ? r.trial_ends_at : null);
  return { ok, status: patch.status, until: until ? brDay(until) : undefined };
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
