import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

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
export async function requireRestaurant() {
  const user = await requireUser();
  const restaurants = await db.restaurantsForUser(user);
  if (!restaurants.length) redirect(user.platformAdmin ? "/admin" : "/painel/login?erro=sem-restaurante");
  const chosen = (await cookies()).get(RESTAURANT_COOKIE)?.value;
  const restaurant = restaurants.find((r) => r.id === chosen) ?? restaurants[0];
  return { user, restaurant, restaurants };
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.platformAdmin) redirect("/painel");
  return user;
}
