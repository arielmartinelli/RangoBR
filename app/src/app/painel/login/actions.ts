"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getStaff, homeFor } from "@/lib/ops/staff";
import { staffEmail } from "@/lib/staff-id";

const ENTERING_COOKIE = "rango_entering";

export type LoginState = { error?: string; email?: string; to?: string; at?: number };

/** no redirige: devuelve adónde ir, así la pantalla puede hacer la animación de entrada antes */
export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const team = form.get("mode") === "team";
  const password = String(form.get("password") ?? "");
  // equipe: usuario + PIN del restaurante (ver lib/staff-id.ts)
  const typed = String(form.get(team ? "username" : "email") ?? "").trim();
  const slug = String(form.get("slug") ?? "").trim().toLowerCase();
  if (!typed || !password || (team && !slug)) return { error: team ? "Preencha usuário e PIN." : "Preencha e-mail e senha.", email: typed, at: Date.now() };
  const email = team ? staffEmail(typed, slug) : typed;
  // la casilla viene marcada por defecto: si no llega, es que la desmarcó
  const remember = form.get("remember") === "on";
  const user = await db.signIn(email, password, remember);
  if (!user) return { error: team ? "Usuário ou PIN incorretos." : "E-mail ou senha incorretos.", email: typed, at: Date.now() };
  // durante la animación de entrada la página de login no tiene que redirigir sola (ver page.tsx)
  (await cookies()).set(ENTERING_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/painel/login", maxAge: 10 });
  if (user.platformAdmin) return { to: "/admin", at: Date.now() };
  // cada función entra a su pantalla: garçom al app, cozinha a la pantalla de pedidos, caixa al salão
  const staff = await getStaff();
  return { to: staff ? homeFor(staff.role) : "/painel", at: Date.now() };
}

export async function logout() {
  await db.signOut();
  redirect("/painel/login");
}
