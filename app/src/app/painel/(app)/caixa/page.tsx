import { redirect } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { CaixaView } from "./caixa-view";
import "@/components/staff/staff.css";

/** Caixa do dia (dono, gerente, caixa): lo cobrado por forma de pago, para cerrar e imprimir */
export default async function CaixaPage() {
  const { restaurant } = await requireRestaurant(["owner", "manager", "cashier"]);
  if (restaurant.plan !== "garcom") redirect("/painel");
  return <CaixaView />;
}
