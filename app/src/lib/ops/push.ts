import "server-only";
import webpush from "web-push";
import { store } from "./store";
import type { PushSub } from "./types";

/**
 * Avisos al celular del garçom (Web Push). Funcionan con la pantalla bloqueada.
 * Necesitan VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY en el servidor; sin ellas, no se manda nada
 * (el resto del sistema sigue andando: las pantallas se actualizan solas).
 */
// al pegar las claves en Vercel a veces se cuelan espacios o saltos de línea: se limpian
const clean = (v: string | undefined) => (v ?? "").replace(/\s+/g, "").replace(/^["']|["']$/g, "");
const PUBLIC = clean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY);
const PRIVATE = clean(process.env.VAPID_PRIVATE_KEY);
const SUBJECT = clean(process.env.VAPID_SUBJECT) || "mailto:contato@rango.app";

/** una clave mal cargada solo apaga los avisos: nunca rompe el build ni los pedidos */
function setup() {
  if (!PUBLIC || !PRIVATE) return false;
  try {
    webpush.setVapidDetails(SUBJECT, PUBLIC, PRIVATE);
    return true;
  } catch (e) {
    console.error("[rango push] claves VAPID inválidas, avisos desactivados:", (e as Error).message);
    return false;
  }
}
export const PUSH_ENABLED = setup();
export const PUSH_PUBLIC_KEY = PUSH_ENABLED ? PUBLIC : "";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

/** manda el aviso a todos los dispositivos de esos usuarios; borra las suscripciones vencidas */
export async function notify(restaurantId: string, userIds: string[], payload: PushPayload) {
  if (!PUSH_ENABLED || !userIds.length) return;
  try {
    const subs = await store.list<PushSub>("push_subscriptions", { match: { restaurant_id: restaurantId }, in: { user_id: [...new Set(userIds)] } });
    const body = JSON.stringify({ url: "/garcom", ...payload });
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 300, urgency: "high" });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await store.remove("push_subscriptions", { id: s.id });
        else console.warn("[rango push]", code, (e as Error).message);
      }
    }));
  } catch (e) {
    // un aviso que falla nunca tiene que romper un pedido
    console.warn("[rango push] falhou", e);
  }
}
