import "server-only";
import { DEMO_MODE } from "../env";
import { demoRepo } from "./demo";
import type { Repo } from "./repo";
import { supabaseRepo } from "./supabase";

/** el repositorio activo: Supabase si está configurado, si no el modo demo */
export const db: Repo = DEMO_MODE ? demoRepo : supabaseRepo;
export { DEMO_MODE };
export * from "./types";
