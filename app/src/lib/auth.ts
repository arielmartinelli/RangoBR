import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { listMembers } from "./ops/service";
import type { Role } from "./ops/types";

export const RESTAURANT_COOKIE = "rango_restaurant";

/** usuario logueado o redirección al login */
export async function requireUser() {
  const user = await db.currentUser();
  if (!user) redirect("/painel/login");
  return user;
}

/**
 * Restaurante con el que trabaja el painel. Siempre sale de la sesión (nunca del formulario),
 * así nadie puede editar un restaurante ajeno mandando otro id.
 */
export async function requireRestaurant(roles: Role[] = ["owner", "manager"]) {
  const user = await requireUser();
  const restaurants = await db.restaurantsForUser(user);
  if (!restaurants.length) redirect(user.platformAdmin ? "/admin" : "/painel/login?erro=sem-restaurante");
  const chosen = (await cookies()).get(RESTAURANT_COOKIE)?.value;
  const restaurant = restaurants.find((r) => r.id === chosen) ?? restaurants[0];
  // el rol decide qué partes del painel ve cada uno (garçom y cozinha tienen sus propias pantallas)
  const role: Role | undefined = user.platformAdmin ? "owner" : ((await listMembers(restaurant.id)).find((m) => m.user_id === user.id)?.role);
  // sin fila en el equipo no hay permisos (antes quedaba como dueño)
  if (!role) redirect("/painel/login?erro=sem-acesso");
  if (!roles.includes(role)) redirect(role === "waiter" ? "/garcom" : role === "kitchen" ? "/cozinha" : role === "cashier" && restaurant.plan === "garcom" ? "/painel/salao" : "/painel/login?erro=sem-acesso");
  return { user, restaurant, restaurants, role };
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.platformAdmin) redirect("/painel");
  return user;
}
