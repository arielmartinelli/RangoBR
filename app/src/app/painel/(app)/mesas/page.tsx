import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { THEME_META } from "@/lib/themes";
import { MesasEditor } from "./mesas-editor";
import "@/components/staff/staff.css";

/** Mesas e QR: praças, mesas con su QR propio (para pedir desde la mesa) y la taxa de serviço */
export default async function MesasPage() {
  const { restaurant: r } = await requireRestaurant();
  if (r.plan !== "garcom") redirect("/painel/qr");
  const h = await headers();
  const base = (process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`).replace(/\/$/, "");
  return (
    <MesasEditor
      base={`${base}/${r.slug}`}
      info={{ name: r.name, tagline: r.tagline, accent: THEME_META[r.theme].accent, features: ["Cardápio", "Pedir", "Chamar garçom", "Conta"].join("  ·  ") }}
      fee={r.service_fee_pct ?? 10}
      pay={{ pix_key: r.pix_key ?? "", pix_name: r.pix_name ?? "", pix_city: r.pix_city ?? "" }}
      needOpen={r.guest_orders === "open_table"}
    />
  );
}
