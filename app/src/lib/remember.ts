/**
 * "Manter conectado": con la casilla marcada la sesión dura 30 días en ese dispositivo;
 * sin marcar, las cookies de sesión no tienen vencimiento y se borran al cerrar el navegador.
 * Se recuerda en la cookie `rango_remember` ("0" = no recordar) y se aplica cada vez que se
 * escriben las cookies de sesión (al entrar y cuando proxy.ts renueva la sesión de Supabase).
 */
export const REMEMBER_COOKIE = "rango_remember";
export const REMEMBER_DAYS = 30;

type CookieOptions = { maxAge?: number; expires?: Date | number | string; [k: string]: unknown };

export function withRemember<T extends CookieOptions | undefined>(options: T, remember: boolean): T {
  const o = { ...(options ?? {}) } as CookieOptions;
  // borrar una cookie (maxAge 0) se respeta siempre
  if (o.maxAge === 0) return o as T;
  if (remember) { o.maxAge = REMEMBER_DAYS * 24 * 60 * 60; delete o.expires; }
  else { delete o.maxAge; delete o.expires; }
  return o as T;
}

export const rememberFrom = (value: string | undefined) => value !== "0";
