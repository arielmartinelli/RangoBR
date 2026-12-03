import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { baseCss } from "@/lib/themes";
import { WithLang } from "@/components/with-lang";
import { accessState } from "@/lib/billing";
import { db } from "@/lib/db";
import { AdminShell } from "./admin-shell";
import { FILTERS, type Counts } from "./filters";
import "../painel/(app)/painel.css";
import "./admin.css";

export const metadata: Metadata = { title: "Superadmin", robots: { index: false } };

/** superadmin: la misma barra lateral del painel, con los colores de Rango */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  // contadores de la barra lateral (todos, en teste, pagando, vencidos)
  const states = (await db.listAllRestaurants()).map((r) => accessState(r));
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, states.filter((s) => f.match(s)).length])) as Counts;
  return (
    <>
      <link rel="stylesheet" href={baseCss()} precedence="base" />
      <WithLang><AdminShell email={user.email} userId={user.id} counts={counts}>{children}</AdminShell></WithLang>
    </>
  );
}
