import { NextResponse, type NextRequest } from "next/server";
import { store } from "@/lib/ops/store";
import { cozinhaView, garcomView, salaoView, salesOf, setupData, tableDetail } from "@/lib/ops/service";
import { getStaff, opsErrorMessage } from "@/lib/ops/staff";
import { parseOptions } from "@/lib/options";
import type { Category, Product } from "@/lib/db/types";

/** datos en vivo de las pantallas del equipo (garçom, cozinha, salão). Se consultan cada pocos segundos. */
export async function GET(req: NextRequest) {
  const ctx = await getStaff();
  if (!ctx) return NextResponse.json({ error: "Sessão expirada. Entre de novo." }, { status: 401 });
  if (ctx.restaurant.plan !== "garcom") return NextResponse.json({ error: "Disponível no plano Rango Garçom." }, { status: 403 });
  const q = req.nextUrl.searchParams;
  try {
    const view = q.get("view");
    const data =
      view === "garcom" ? await garcomView(ctx)
      : view === "cozinha" ? await cozinhaView(ctx, q.get("station"))
      : view === "salao" ? await salaoView(ctx)
      : view === "table" ? await tableDetail(ctx, q.get("id") ?? "")
      : view === "caixa" ? await salesOf(ctx, q.get("day") ?? undefined)
      : view === "setup" ? await setupData(ctx)
      : view === "menu" ? await menu(ctx.restaurant.id)
      : null;
    if (!data) return NextResponse.json({ error: "Tela inválida." }, { status: 400 });
    return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: opsErrorMessage(e) }, { status: 400 });
  }
}

async function menu(rid: string) {
  const [categories, products] = await Promise.all([
    store.list<Category>("categories", { match: { restaurant_id: rid }, order: "position" }),
    store.list<Product>("products", { match: { restaurant_id: rid, available: true }, order: "position" }),
  ]);
  return { categories: categories.map((c) => ({ id: c.id, name: c.name })), products: products.map((p) => ({ id: p.id, category_id: p.category_id, name: p.name, price_cents: p.price_cents, options: parseOptions(p.options) })) };
}
