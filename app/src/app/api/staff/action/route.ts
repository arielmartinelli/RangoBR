import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import * as ops from "@/lib/ops/service";
import { getStaff, opsErrorMessage } from "@/lib/ops/staff";
import type { ItemStatus, PayMethod, Role } from "@/lib/ops/types";

/**
 * Acciones del equipo. Cada una verifica el rol adentro de lib/ops/service.ts.
 * Body: { op: "...", ...datos }
 */
type Body = Record<string, unknown> & { op?: string };
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => Number(v);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export async function POST(req: NextRequest) {
  const ctx = await getStaff();
  if (!ctx) return NextResponse.json({ error: "Sessão expirada. Entre de novo." }, { status: 401 });
  if (ctx.restaurant.plan !== "garcom") return NextResponse.json({ error: "Disponível no plano Rango Garçom." }, { status: 403 });
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Pedido inválido." }, { status: 400 }); }
  try {
    let out: unknown = null;
    switch (b.op) {
      // operación
      case "item_status": await ops.setItemStatus(ctx, strs(b.ids), s(b.status) as ItemStatus); break;
      case "resolve_call": await ops.resolveCall(ctx, s(b.id)); break;
      case "order": await ops.staffOrder(ctx, s(b.table_id), s(b.tab), Array.isArray(b.items) ? b.items : [], s(b.ref) || null); break;
      case "table_open": await ops.openTable(ctx, s(b.table_id)); break;
      case "on_shift": await ops.setOnShift(ctx, Boolean(b.on), s(b.user_id) || ctx.userId); break;
      case "assign": await ops.assignWaiter(ctx, s(b.session_id), s(b.waiter_id) || null); break;
      case "payment_add": await ops.addPayment(ctx, s(b.session_id), s(b.method) as PayMethod, n(b.amount_cents), b.with_fee === undefined ? n(b.fee_cents) > 0 : Boolean(b.with_fee)); break;
      case "payment_remove": await ops.removePayment(ctx, s(b.id)); break;
      case "close": await ops.closeSession(ctx, s(b.session_id), b.force === true); break;
      case "push_sub": await ops.savePushSubscription(ctx, b.sub as Parameters<typeof ops.savePushSubscription>[1]); break;
      // configuración
      case "sector_add": await ops.addSector(ctx, s(b.name)); break;
      case "sector_rename": await ops.renameSector(ctx, s(b.id), s(b.name)); break;
      case "sector_delete": await ops.deleteSector(ctx, s(b.id)); break;
      case "tables_add": out = await ops.addTables(ctx, s(b.labels), s(b.sector_id) || null); break;
      case "table_update": await ops.updateTable(ctx, s(b.id), { ...(b.label !== undefined ? { label: s(b.label) } : {}), ...(b.sector_id !== undefined ? { sector_id: s(b.sector_id) || null } : {}) }); break;
      case "table_token": await ops.rotateTableToken(ctx, s(b.id)); break;
      case "table_delete": await ops.deleteTable(ctx, s(b.id)); break;
      case "station_add": await ops.addStation(ctx, s(b.name)); break;
      case "station_rename": await ops.renameStation(ctx, s(b.id), s(b.name)); break;
      case "station_delete": await ops.deleteStation(ctx, s(b.id)); break;
      case "category_station": await ops.setCategoryStation(ctx, s(b.category_id), s(b.station_id) || null); break;
      case "staff_add": await ops.addStaff(ctx, { name: s(b.name), email: s(b.email), password: s(b.password), username: s(b.username), pin: s(b.pin), role: s(b.role) as Role, sectors: strs(b.sectors) }); break;
      case "staff_update": await ops.updateStaff(ctx, s(b.user_id), { ...(b.name !== undefined ? { name: s(b.name) } : {}), ...(b.role !== undefined ? { role: s(b.role) as Role } : {}), ...(b.password ? { password: s(b.password) } : {}) }); break;
      case "staff_sectors": await ops.setStaffSectors(ctx, s(b.user_id), strs(b.sectors)); break;
      case "staff_remove": await ops.removeStaff(ctx, s(b.user_id)); break;
      case "settings": await ops.saveGarcomSettings(ctx, { ...(b.assignment_mode !== undefined ? { assignment_mode: s(b.assignment_mode) } : {}), ...(b.service_fee_pct !== undefined ? { service_fee_pct: n(b.service_fee_pct) } : {}), ...(b.pix_key !== undefined ? { pix_key: s(b.pix_key), pix_name: s(b.pix_name), pix_city: s(b.pix_city) } : {}), ...(b.guest_orders !== undefined ? { guest_orders: s(b.guest_orders) } : {}) }); break;
      default: return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }
    if (b.op === "settings") { revalidatePath("/painel", "layout"); revalidatePath(`/${ctx.restaurant.slug}`); }
    return NextResponse.json({ ok: true, result: out });
  } catch (e) {
    return NextResponse.json({ error: opsErrorMessage(e) }, { status: 400 });
  }
}
