/**
 * Entrada del equipo con usuario + PIN (garçom, cozinha, recepção): mucha gente del salón no usa e-mail.
 * Por debajo cada persona es un usuario normal de Supabase con un e-mail interno que nadie ve:
 *   carla--boteco-da-vila@equipe.rango.app   y el PIN de 6 números como contraseña.
 * Dueño y gerente entran con e-mail y contraseña.
 */
export const STAFF_DOMAIN = "equipe.rango.app";
export const USERNAME_RE = /^[a-z0-9][a-z0-9.]{1,23}$/;
export const PIN_RE = /^\d{6}$/;

/** "Carla Souza" → "carla.souza" */
export const normUsername = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "").replace(/\.{2,}/g, ".").replace(/^\.|\.$/g, "").slice(0, 24);

export const staffEmail = (username: string, slug: string) => `${normUsername(username)}--${slug}@${STAFF_DOMAIN}`;

/** usuario si el e-mail es uno interno del equipo; null si es un e-mail de verdad */
export const staffUsername = (email: string) => (email.toLowerCase().endsWith(`@${STAFF_DOMAIN}`) ? email.split("--")[0] : null);
