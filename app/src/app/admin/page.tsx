import { getT } from "@/lib/i18n/server";
import { accessState, canResume, trialDaysLeft } from "@/lib/billing";
import { db } from "@/lib/db";
import { THEME_META } from "@/lib/themes";
import { filterOf, FILTERS, type Counts } from "./filters";
import { RestaurantList, type AdminRow } from "./restaurant-list";

/** lista de restaurantes: números, buscador, filtros y acceso a editar cada uno */
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ f?: string; apagado?: string }> }) {
  const t = await getT();
  const { f, apagado } = await searchParams;
  const restaurants = await db.listAllRestaurants();
  const rows: AdminRow[] = restaurants.map((r) => ({
    id: r.id, name: r.name, initials: r.initials, slug: r.slug, theme: THEME_META[r.theme].name, accent: THEME_META[r.theme].accent,
    plan: r.plan, state: accessState(r), days: trialDaysLeft(r), canResume: canResume(r), created: new Date(r.created_at).toLocaleDateString("pt-BR"),
  }));
  const counts = Object.fromEntries(FILTERS.map((x) => [x.id, rows.filter((r) => x.match(r.state)).length])) as Counts;
  const endingSoon = rows.filter((r) => r.state === "trial" && r.days !== null && r.days <= 2).length;

  return (
    <div className="adm-page">
      {apagado && <p className="adm-flash" role="status">{t("{r} foi apagado.", { r: apagado })}</p>}
      <div className="admin-stats">
        <div className="admin-stat"><b>{rows.length}</b><small>{t("restaurantes")}</small></div>
        <div className="admin-stat ok"><b>{counts.active}</b><small>{t("pagando")}</small></div>
        <div className="admin-stat warn"><b>{counts.trial}</b><small>{t("em teste")}{endingSoon ? ` · ${t("{n} acabando", { n: endingSoon })}` : ""}</small></div>
        <div className="admin-stat bad"><b>{counts.off}</b><small>{t("vencidos ou pausados")}</small></div>
      </div>
      <RestaurantList rows={rows} filter={filterOf(f)} counts={counts} />
    </div>
  );
}
