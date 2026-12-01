/**
 * Dirección pública del sitio (vista previa de WhatsApp, QR, links absolutos).
 * Orden: NEXT_PUBLIC_SITE_URL → dominio de producción de Vercel → localhost.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

/** convierte una ruta relativa (/demo/x.jpg) en absoluta */
export const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`);
