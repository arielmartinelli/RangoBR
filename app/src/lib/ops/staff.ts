import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RESTAURANT_COOKIE } from "../auth";
import { db } from "../db";
import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from "../env";
import { listMembers, memberName, OpsError, type StaffCtx } from "./service";
import type { Role } from "./types";

/** quién está usando la pantalla del equipo, en qué restaurante y con qué rol (null si no hay sesión) */
export async function getStaff(): Promise<StaffCtx | null> {
  const user = await db.currentUser();
  if (!user) return null;
  const restaurants = await db.restaurantsForUser(user);
  if (!restaurants.length) return null;
  const chosen = (await cookies()).get(RESTAURANT_COOKIE)?.value;
  const restaurant = restaurants.find((r) => r.id === chosen) ?? restaurants[0];
  const m = (await listMembers(restaurant.id)).find((x) => x.user_id === user.id);
  if (!m && !user.platformAdmin) return null;
  return { userId: user.id, role: m?.role ?? "owner", restaurant, name: memberName(m) || user.email.split("@")[0] };
}

/** para páginas: sin sesión va al login; sin el rol, a su pantalla */
export async function requireStaff(roles: Role[]): Promise<StaffCtx> {
  const ctx = await getStaff();
  if (!ctx) redirect("/painel/login");
  if (ctx.restaurant.plan !== "garcom") redirect("/painel");
  if (!roles.includes(ctx.role)) redirect(homeFor(ctx.role));
  return ctx;
}

/** pantalla de inicio de cada rol */
export function homeFor(role: Role) {
  return role === "waiter" ? "/garcom" : role === "kitchen" ? "/cozinha" : role === "cashier" ? "/painel/salao" : "/painel";
}

/** respuesta de error de las APIs del equipo: el mensaje de OpsError se muestra, el resto no */
export function opsErrorMessage(e: unknown) {
  if (e instanceof OpsError) return e.message;
  console.error(e);
  return "Algo deu errado. Tente de novo.";
}

/** datos para que las pantallas escuchen cambios al instante (Supabase Realtime). En demo: null. */
export function realtimeFor(ctx: StaffCtx) {
  return DEMO_MODE ? null : { url: SUPABASE_URL, key: SUPABASE_ANON_KEY, restaurantId: ctx.restaurant.id };
}
