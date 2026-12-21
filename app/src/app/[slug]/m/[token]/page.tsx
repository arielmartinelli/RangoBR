import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { DemoBack } from "@/components/demo-back";
import { ThemeMount, type PublicMenu } from "@/components/theme-mount";
import { DEMO_RESTAURANT_ID } from "@/lib/db/seed";
import { db } from "@/lib/db";
import { guestTable } from "@/lib/ops/service";
import { parseOptions } from "@/lib/options";
import { guestLang } from "@/lib/guest-lang";
import { baseCss, engineJs, THEME_META, themeCss, themeJs } from "@/lib/themes";

type Props = { params: Promise<{ slug: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, token } = await params;
  const g = await guestTable(slug, token);
  // el link de una mesa no se indexa ni se comparte como página del local
  return { title: g ? `${g.restaurant.name} · Mesa ${g.table.label}` : "Rango", robots: { index: false, follow: false } };
}

/** el QR de cada mesa (plan Garçom): el mismo cardápio, pero se puede pedir, chamar o garçom y pedir a conta */
export default async function TablePage({ params }: Props) {
  const { slug, token } = await params;
  const g = await guestTable(slug, token);
  if (!g) {
    // restaurante sin plan Garçom o QR viejo: se muestra la página normal del local
    const r = await db.getRestaurantBySlug(slug);
    // (si la prueba venció, la página del local muestra el aviso de pausado)
    if (r && r.status !== "canceled") redirect(`/${r.slug}`);
    notFound();
  }
  const { restaurant: r, table } = g;
  // restaurante de demostración: botón para volver a la landing (en el idioma que eligió)
  const isDemo = r.id === DEMO_RESTAURANT_ID;
  const lang = (await cookies()).get("rango_lang")?.value === "es" ? "es" : "pt";
  const menu = await db.getPublicMenu(r.id);
  const data: PublicMenu = {
    restaurant: {
      slug: r.slug, name: r.name, initials: r.initials, tagline: r.tagline, review_url: r.review_url,
      instagram: r.instagram, wifi_ssid: r.wifi_ssid, wifi_password: r.wifi_password, logo_url: r.logo_url,
    },
    categories: menu.categories.map(({ id, name }) => ({ id, name })),
    products: menu.products.map(({ id, category_id, name, description, price_cents, photo_url, tag, options, allergens }) => ({ id, category_id, name, description, price_cents, photo_url, tag, options: parseOptions(options), allergens: allergens ?? "" })),
    plan: r.plan,
    service_fee_pct: r.service_fee_pct ?? 10,
  };

  return (
    <>
      <link rel="stylesheet" href={THEME_META[r.theme].fonts} precedence="fonts" />
      <link rel="stylesheet" href={baseCss()} precedence="base" />
      <link rel="stylesheet" href={themeCss(r.theme)} precedence="theme" />
      <link rel="preload" as="script" href={engineJs()} />
      <link rel="preload" as="script" href={themeJs(r.theme)} />
      <ThemeMount theme={r.theme} data={data} table={table.label} lang={guestLang(await headers())} orderApi={`/api/mesa/${r.slug}/${token}`} />
      {isDemo && <DemoBack lang={lang} />}
    </>
  );
}
