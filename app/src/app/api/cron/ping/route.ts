import { NextResponse, type NextRequest } from "next/server";
import { DEMO_RESTAURANT_ID } from "@/lib/db/seed";
import { store } from "@/lib/ops/store";

/**
 * Consulta diaria (vercel.json). Supabase pausa los proyectos gratis después de una semana sin uso
 * y todos los QR dejan de andar: con esto la base siempre tiene actividad.
 * Si existe CRON_SECRET, Vercel lo manda solo y se exige.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    await store.list("restaurants", { match: { id: DEMO_RESTAURANT_ID }, limit: 1 });
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[ping]", e);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
