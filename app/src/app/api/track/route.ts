import { db, EVENT_TYPES, type EventType } from "@/lib/db";

/** métricas públicas: escaneo del QR, clic en avaliar, Wi-Fi copiado, cardápio abierto */
export async function POST(req: Request) {
  try {
    const { slug, type } = (await req.json()) as { slug?: string; type?: string };
    if (typeof slug === "string" && /^[a-z0-9-]{3,60}$/.test(slug) && EVENT_TYPES.includes(type as EventType)) {
      await db.trackEvent(slug, type as EventType);
    }
  } catch {
    // una métrica perdida no tiene que romper nada
  }
  return new Response(null, { status: 204 });
}
