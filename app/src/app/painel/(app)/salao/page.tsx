import { redirect } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { realtimeFor } from "@/lib/ops/staff";
import { SalaoView } from "./salao-view";
import "@/components/staff/staff.css";

/** Salão (dono, gerente, caixa): mapa de mesas en vivo, chamados y cobro */
export default async function SalaoPage() {
  const { user, restaurant, role } = await requireRestaurant(["owner", "manager", "cashier"]);
  if (restaurant.plan !== "garcom") redirect("/painel");
  return <SalaoView role={role} rt={realtimeFor({ userId: user.id, role, restaurant, name: "" })} />;
}
