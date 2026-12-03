import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { EquipeEditor } from "./equipe-editor";
import "@/components/staff/staff.css";

/** Equipe e cozinha: quem trabalha (garçom, cozinha, caixa, gerente), cómo se reparten las mesas y qué va a cada pantalla */
export default async function EquipePage() {
  const { user, restaurant: r, role } = await requireRestaurant();
  if (r.plan !== "garcom") redirect("/painel");
  const h = await headers();
  const base = (process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`).replace(/\/$/, "");
  return <EquipeEditor me={user.id} myRole={role} mode={r.assignment_mode ?? "rotation"} base={base} slug={r.slug} />;
}
