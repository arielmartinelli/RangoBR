import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { SITE_URL } from "./site";
import { setStaffPassword, store, userEmail } from "./ops/store";

/**
 * Links de acceso de un solo uso: invitación (el dueño crea su contraseña la primera vez)
 * y recuperar contraseña. En la base solo se guarda el hash del token.
 */
export type AccessPurpose = "invite" | "reset";
type LinkRow = { id: string; token_hash: string; user_id: string; purpose: AccessPurpose; expires_at: string; used_at: string | null };

const HOURS: Record<AccessPurpose, number> = { invite: 24 * 7, reset: 2 };
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** origen del sitio según quién navega (sirve igual en localhost y en producción) */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return SITE_URL;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** crea un link nuevo (los anteriores sin usar de esa persona dejan de valer) */
export async function createAccessLink(userId: string, purpose: AccessPurpose): Promise<string> {
  await store.remove("access_links", { user_id: userId, used_at: null });
  const token = randomBytes(24).toString("base64url");
  await store.insert("access_links", { token_hash: hash(token), user_id: userId, purpose, expires_at: new Date(Date.now() + HOURS[purpose] * 3_600_000).toISOString() });
  return `${await siteOrigin()}/acesso/${token}`;
}

async function find(token: string): Promise<LinkRow | null> {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const row = (await store.list<LinkRow>("access_links", { match: { token_hash: hash(token) }, limit: 1 }))[0];
  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

/** datos para mostrar la página del link; null si venció, ya se usó o no existe */
export async function readAccessLink(token: string) {
  const row = await find(token);
  if (!row) return null;
  const email = await userEmail(row.user_id);
  return email ? { purpose: row.purpose, email, userId: row.user_id } : null;
}

/** guarda la contraseña nueva y quema el link; devuelve el e-mail para iniciar sesión */
export async function redeemAccessLink(token: string, password: string): Promise<string | null> {
  const row = await find(token);
  if (!row) return null;
  const email = await userEmail(row.user_id);
  if (!email) return null;
  await setStaffPassword(row.user_id, password);
  await store.update("access_links", { id: row.id }, { used_at: new Date().toISOString() });
  return email;
}
