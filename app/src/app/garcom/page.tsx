import type { Metadata, Viewport } from "next";
import { PUSH_PUBLIC_KEY } from "@/lib/ops/push";
import { realtimeFor, requireStaff } from "@/lib/ops/staff";
import { GarcomApp } from "./garcom-app";
import "@/components/staff/staff.css";

export const metadata: Metadata = {
  title: "Garçom",
  manifest: "/garcom.webmanifest",
  appleWebApp: { capable: true, title: "Rango Garçom", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-180.png" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#F4EEE4", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

/** app del garçom: sus chamados, lo que está pronto para llevar y el mapa de mesas */
export default async function GarcomPage() {
  const ctx = await requireStaff(["waiter", "manager", "owner", "cashier"]);
  return <GarcomApp restaurant={ctx.restaurant.name} me={{ id: ctx.userId, name: ctx.name, role: ctx.role }} pushKey={PUSH_PUBLIC_KEY} rt={realtimeFor(ctx)} />;
}
