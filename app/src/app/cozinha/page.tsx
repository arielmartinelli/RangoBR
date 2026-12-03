import type { Metadata, Viewport } from "next";
import { realtimeFor, requireStaff } from "@/lib/ops/staff";
import { CozinhaApp } from "./cozinha-app";
import "@/components/staff/staff.css";

export const metadata: Metadata = {
  title: "Cozinha",
  manifest: "/cozinha.webmanifest",
  appleWebApp: { capable: true, title: "Rango Cozinha", statusBarStyle: "black-translucent" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#121110", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

/** pantalla de cocina / bar (KDS): los pedidos por estación, del más viejo al más nuevo */
export default async function CozinhaPage() {
  const ctx = await requireStaff(["kitchen", "manager", "owner", "cashier"]);
  // la recepção mira cómo va la cocina, pero no cambia el estado de los platos
  return <CozinhaApp restaurant={ctx.restaurant.name} rt={realtimeFor(ctx)} readOnly={ctx.role === "cashier"} user={ctx.userId} />;
}
