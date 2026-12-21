import type { Restaurant } from "./db/types";

/**
 * Prueba gratis y acceso al servicio. Una sola regla para la app y para la base
 * (en Supabase la misma regla está en private.restaurant_open, supabase/fase3-teste.sql).
 *
 * - active: todo funciona.
 * - trial: todo funciona hasta trial_ends_at. Sin fecha (restaurantes viejos o el demo) no vence.
 * - trial vencido, past_due o canceled: el QR y los pedidos se pausan. El dueño sigue
 *   entrando al painel, ve el aviso y no pierde nada de lo cargado.
 */
export const TRIAL_DAYS = 7;

type Billing = Pick<Restaurant, "status"> & { trial_ends_at?: string | null };

export function trialEndsFrom(from = new Date()): string {
  return new Date(from.getTime() + TRIAL_DAYS * 86_400_000).toISOString();
}

export function trialExpired(r: Billing, now = Date.now()): boolean {
  return r.status === "trial" && !!r.trial_ends_at && new Date(r.trial_ends_at).getTime() <= now;
}

/** ¿se puede sacar la pausa sin renovar? (no, si la prueba venció mientras tanto) */
export const canResume = (r: { trial_ends_at?: string | null }, now = Date.now()) => !r.trial_ends_at || new Date(r.trial_ends_at).getTime() > now;

/** ¿el QR y los pedidos funcionan? */
export function isOpen(r: Billing, now = Date.now()): boolean {
  return r.status === "active" || (r.status === "trial" && !trialExpired(r, now));
}

/** días que le quedan a la prueba (redondeado hacia arriba); null si no está en prueba o no vence */
export function trialDaysLeft(r: Billing, now = Date.now()): number | null {
  if (r.status !== "trial" || !r.trial_ends_at) return null;
  return Math.max(0, Math.ceil((new Date(r.trial_ends_at).getTime() - now) / 86_400_000));
}

export type AccessState = "active" | "trial" | "expired" | "past_due" | "canceled";

export function accessState(r: Billing, now = Date.now()): AccessState {
  if (r.status === "trial") return trialExpired(r, now) ? "expired" : "trial";
  return r.status;
}

/** link para que el dueño hable con Rango y active el plan */
export const RANGO_CONTACT_URL = "https://ig.me/m/rango.cardapio";
