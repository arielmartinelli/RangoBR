import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { baseCss } from "@/lib/themes";
import { WithLang } from "@/components/with-lang";
import { AdminShell } from "./admin-shell";
import "../painel/(app)/painel.css";
import "./admin.css";

export const metadata: Metadata = { title: "Superadmin", robots: { index: false } };

/** superadmin: la misma barra lateral del painel, con los colores de Rango */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <>
      <link rel="stylesheet" href={baseCss()} precedence="base" />
      <WithLang><AdminShell email={user.email} userId={user.id}>{children}</AdminShell></WithLang>
    </>
  );
}
