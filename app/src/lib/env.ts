import "server-only";

/**
 * Configuración. Si faltan las claves de Supabase, la app corre en MODO DEMO:
 * los datos se guardan en .data/demo-db.json y el login es con usuarios de prueba.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
/** solo para el superadmin (crear usuarios dueños). Nunca llega al navegador. */
export const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
/** RANGO_DEMO=1 (npm run dev:demo) fuerza el modo demo aunque haya claves de Supabase */
export const DEMO_MODE = process.env.RANGO_DEMO === "1" || !(SUPABASE_URL && SUPABASE_ANON_KEY);
/** firma de la cookie de sesión del modo demo */
export const SESSION_SECRET = process.env.SESSION_SECRET ?? "rango-dev-secret-change-me";
