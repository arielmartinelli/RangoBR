"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export type LoginState = { error?: string; email?: string; to?: string; at?: number };

/** no redirige: devuelve adónde ir, así la pantalla puede hacer la animación de entrada antes */
export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Preencha e-mail e senha.", email, at: Date.now() };
  const user = await db.signIn(email, password);
  if (!user) return { error: "E-mail ou senha incorretos.", email, at: Date.now() };
  return { to: user.platformAdmin ? "/admin" : "/painel", at: Date.now() };
}

export async function logout() {
  await db.signOut();
  redirect("/painel/login");
}
