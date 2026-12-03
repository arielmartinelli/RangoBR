"use server";

import { redirect } from "next/navigation";
import { createAccessLink, redeemAccessLink } from "@/lib/access";
import { db, DEMO_MODE } from "@/lib/db";
import { EMAIL_ENABLED, sendResetEmail } from "@/lib/email";
import { getStaff, homeFor } from "@/lib/ops/staff";
import { findUserByEmail, store } from "@/lib/ops/store";
import { staffUsername } from "@/lib/staff-id";

export type PassState = { error?: string; at?: number };

/** el link de invitación o de recuperar: guarda la contraseña nueva y entra directo */
export async function setPasswordFromLink(token: string, _prev: PassState, f: FormData): Promise<PassState> {
  const password = String(f.get("password") ?? "");
  const confirm = String(f.get("confirm") ?? "");
  if (password.length < 8) return { error: "A senha precisa de pelo menos 8 caracteres.", at: Date.now() };
  if (password !== confirm) return { error: "As duas senhas não são iguais.", at: Date.now() };
  const email = await redeemAccessLink(token, password);
  if (!email) return { error: "Este link venceu ou já foi usado. Peça um novo.", at: Date.now() };
  const user = await db.signIn(email, password, true);
  if (!user) redirect("/painel/login?ok=senha");
  if (user.platformAdmin) redirect("/admin");
  const staff = await getStaff();
  // primera vez en el painel: el tutorial arranca solo
  redirect(staff ? homeFor(staff.role) : "/painel");
}

export type ResetState = { sent?: boolean; error?: string; demoLink?: string; noEmail?: boolean; at?: number };

/** "Esqueci minha senha": siempre responde lo mismo, exista o no el e-mail (así nadie averigua quién tiene cuenta) */
export async function requestReset(_prev: ResetState, f: FormData): Promise<ResetState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Escreva um e-mail válido.", at: Date.now() };
  if (!EMAIL_ENABLED && !DEMO_MODE) return { noEmail: true, at: Date.now() };
  const user = staffUsername(email) ? null : await findUserByEmail(email);
  if (user) {
    // como mucho un link por minuto por persona (que nadie llene la casilla de alguien)
    const recent = await store.list<{ created_at: string }>("access_links", { match: { user_id: user.id }, order: "created_at", desc: true, limit: 1 });
    if (!recent[0] || Date.now() - new Date(recent[0].created_at).getTime() > 60_000) {
      const link = await createAccessLink(user.id, "reset");
      if (DEMO_MODE) return { sent: true, demoLink: link, at: Date.now() };
      await sendResetEmail(user.email, link);
    }
  }
  return { sent: true, at: Date.now() };
}
