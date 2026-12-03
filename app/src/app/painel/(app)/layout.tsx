import { requireRestaurant } from "@/lib/auth";
import { accessState, trialDaysLeft } from "@/lib/billing";
import { baseCss, THEME_META, themeCss } from "@/lib/themes";
import { PanelShell } from "./shell";
import "./painel.css";

export const metadata = { title: "Painel" };

/** el painel usa los colores y letras del tema del restaurante */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, restaurant, restaurants, role } = await requireRestaurant(["owner", "manager", "cashier"]);
  return (
    <>
      <link rel="stylesheet" href={THEME_META[restaurant.theme].fonts} precedence="fonts" />
      <link rel="stylesheet" href={baseCss()} precedence="base" />
      <link rel="stylesheet" href={themeCss(restaurant.theme)} precedence="theme" />
      <PanelShell
        restaurant={{ id: restaurant.id, name: restaurant.name, initials: restaurant.initials, slug: restaurant.slug, plan: restaurant.plan, status: restaurant.status }}
        access={accessState(restaurant)}
        daysLeft={trialDaysLeft(restaurant)}
        restaurants={restaurants.map((r) => ({ id: r.id, name: r.name }))}
        email={user.email}
        userId={user.id}
        isAdmin={user.platformAdmin}
        role={role}
      >
        {children}
      </PanelShell>
    </>
  );
}
