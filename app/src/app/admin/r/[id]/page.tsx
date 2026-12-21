import { notFound } from "next/navigation";
import { accessState, canResume, trialDaysLeft } from "@/lib/billing";
import { db, THEMES } from "@/lib/db";
import { listMembers } from "@/lib/ops/service";
import { SITE_URL } from "@/lib/site";
import { THEME_META } from "@/lib/themes";
import { EditRestaurant } from "./edit-form";

/** ficha de un restaurante en el superadmin: datos, plan, estado, dueño y borrar */
export default async function AdminRestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = (await db.listAllRestaurants()).find((x) => x.id === id);
  if (!r) notFound();
  const members = await listMembers(r.id);
  const owner = members.find((m) => m.role === "owner");
  // fecha de fin de la prueba para el campo <input type="date"> (día en Brasil)
  const until = r.trial_ends_at ? new Date(new Date(r.trial_ends_at).getTime() - 3 * 3600_000).toISOString().slice(0, 10) : "";
  return (
    <EditRestaurant
      r={{ id: r.id, name: r.name, slug: r.slug, initials: r.initials, tagline: r.tagline ?? "", theme: r.theme, plan: r.plan, status: r.status, until, created: new Date(r.created_at).toLocaleDateString("pt-BR") }}
      state={accessState(r)} days={trialDaysLeft(r)} canResume={canResume(r)}
      themes={THEMES.map((th) => ({ id: th, name: THEME_META[th].name, accent: THEME_META[th].accent }))}
      owner={owner ? { name: owner.name, email: owner.email } : null}
      team={members.length}
      site={SITE_URL.replace(/^https?:\/\//, "")}
    />
  );
}
