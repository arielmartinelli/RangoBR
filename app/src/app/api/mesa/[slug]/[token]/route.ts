import { NextResponse, type NextRequest } from "next/server";
import { guestCall, guestOrder, guestState, guestTable, OpsError } from "@/lib/ops/service";

/**
 * API del cliente sentado en la mesa (sin cuenta). El token del QR identifica la mesa.
 *  GET  → lo que pidió la mesa y en qué estado está
 *  POST { action: "order", tab, items: [{ product_id, qty, notes }] }
 *  POST { action: "call", type: "waiter" | "bill", note }
 */
type Ctx = { params: Promise<{ slug: string; token: string }> };

const noStore = { "cache-control": "no-store" };
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status, headers: noStore });

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { slug, token } = await params;
  const g = await guestTable(slug, token);
  if (!g) return err("Mesa não encontrada", 404);
  return NextResponse.json(await guestState(g), { headers: noStore });
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { slug, token } = await params;
  const g = await guestTable(slug, token);
  if (!g) return err("Esta mesa não está aceitando pedidos pelo QR. Chame o garçom.", 404);
  const raw = await req.text();
  if (raw.length > 20_000) return err("Pedido grande demais.");
  let body: { action?: string; tab?: string; items?: unknown; type?: string; note?: string; ref?: string };
  try { body = JSON.parse(raw); } catch { return err("Pedido inválido."); }
  try {
    if (body.action === "order") {
      const res = await guestOrder(g, String(body.tab ?? ""), Array.isArray(body.items) ? body.items : [], typeof body.ref === "string" ? body.ref : null);
      return NextResponse.json({ ok: true, ...res, state: await guestState(g) }, { headers: noStore });
    }
    if (body.action === "call") {
      const res = await guestCall(g, body.type as "waiter" | "bill", String(body.note ?? ""));
      return NextResponse.json({ ok: true, ...res }, { headers: noStore });
    }
    return err("Ação inválida.");
  } catch (e) {
    if (e instanceof OpsError) return err(e.message);
    console.error("[mesa]", e);
    return err("Não conseguimos enviar agora. Tente de novo ou chame o garçom.", 500);
  }
}
