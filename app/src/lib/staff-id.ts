/**
 * Entrada del equipo con usuario + senha (garçom, cozinha, recepção): mucha gente del salón no usa e-mail.
 * Por debajo cada persona es un usuario normal de Supabase con un e-mail interno que nadie ve:
 *   carla@equipe.rango.app   y la senha que le puso el dueño o el encargado.
 * El usuario es único en todo Rango, así al entrar no hace falta el código del restaurante.
 * (Las cuentas viejas eran carla--boteco-da-vila@equipe.rango.app: siguen entrando por el link del equipo.)
 * Dueño y gerente entran con e-mail y contraseña.
 */
export const STAFF_DOMAIN = "equipe.rango.app";
export const USERNAME_RE = /^[a-z0-9][a-z0-9.]{1,23}$/;
export const STAFF_PASSWORD_MIN = 6;

/** "Carla Souza" → "carla.souza" */
export const normUsername = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "").replace(/\.{2,}/g, ".").replace(/^\.|\.$/g, "").slice(0, 24);

export const staffEmail = (username: string) => `${normUsername(username)}@${STAFF_DOMAIN}`;
/** formato viejo, atado al restaurante */
export const legacyStaffEmail = (username: string, slug: string) => `${normUsername(username)}--${slug}@${STAFF_DOMAIN}`;

/** usuario si el e-mail es uno interno del equipo; null si es un e-mail de verdad */
export const staffUsername = (email: string) => (email.toLowerCase().endsWith(`@${STAFF_DOMAIN}`) ? email.split("@")[0].split("--")[0] : null);
