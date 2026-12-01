import type { Metadata, Viewport } from "next";
import { realtimeFor, requireStaff } from "@/lib/ops/staff";
import { CozinhaApp } from "./cozinha-app";
import "@/components/staff/staff.css";

export const metadata: Metadata = { title: "Cozinha", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#121110" };

/** pantalla de cocina / bar (KDS): los pedidos por estación, del más viejo al más nuevo */
export default async function CozinhaPage() {
  const ctx = await requireStaff(["kitchen", "manager", "owner"]);
  return <CozinhaApp restaurant={ctx.restaurant.name} rt={realtimeFor(ctx)} />;
}
