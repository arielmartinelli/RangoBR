import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import { DemoBack } from "@/components/demo-back";
import { Unavailable } from "@/components/unavailable";
import { isOpen } from "@/lib/billing";
import { ThemeMount, type PublicMenu } from "@/components/theme-mount";
import { DEMO_RESTAURANT_ID } from "@/lib/db/seed";
import { db, THEMES, type ThemeId } from "@/lib/db";
import { parseOptions } from "@/lib/options";
import { guestLang } from "@/lib/guest-lang";
import { baseCss, engineJs, THEME_META, themeCss, themeJs } from "@/lib/themes";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ mesa?: string; tema?: string; preview?: string }> };

async function load(slug: string) {
  const r = await db.getRestaurantBySlug(slug);
  if (!r || r.status === "canceled") return null;
  return r;
}

/** con la prueba vencida o el plan pausado, el QR muestra un aviso en lugar del cardápio */
async function loadOpen(slug: string) {
  const r = await load(slug);
  return r && isOpen(r) ? r : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await loadOpen((await params).slug);
  if (!r) return { title: "Rango" };
  // texto de la tarjeta de WhatsApp: la frase del local y lo que se encuentra al escanear
  const has = ["cardápio com fotos e preços", r.review_url && "avaliação no Google", r.wifi_ssid && "senha do Wi-Fi"].filter(Boolean).join(", ");
  const description = `${r.tagline ? r.tagline + ". " : ""}Veja o ${has}.`;
  return {
    title: r.name,
    description,
    openGraph: { type: "website", siteName: "Rango", locale: "pt_BR", title: `${r.name} · Cardápio digital`, description, url: `/${r.slug}` },
    twitter: { card: "summary_large_image", title: `${r.name} · Cardápio digital`, description },
  };
}

/** la página que abre el QR del restaurante */
export default async function RestaurantPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { mesa, tema, preview } = await searchParams;
  const r = await load(slug);
  if (!r) notFound();
  if (!isOpen(r)) return <Unavailable name={r.name} />;
  // vista previa desde el painel (Aparência): otro tema y sin contar métricas
  const isPreview = preview === "1";
  // restaurante de demostración: botón para volver a la landing (en el idioma que eligió)
  const isDemo = r.id === DEMO_RESTAURANT_ID;
  const lang = (await cookies()).get("rango_lang")?.value === "es" ? "es" : "pt";
  const theme: ThemeId = isPreview && THEMES.includes(tema as ThemeId) ? (tema as ThemeId) : r.theme;
  const menu = await db.getPublicMenu(r.id);
  const data: PublicMenu = {
    restaurant: {
      slug: r.slug, name: r.name, initials: r.initials, tagline: r.tagline, review_url: r.review_url,
      instagram: r.instagram, wifi_ssid: r.wifi_ssid, wifi_password: r.wifi_password, logo_url: r.logo_url,
    },
    categories: menu.categories.map(({ id, name }) => ({ id, name })),
    products: menu.products.map(({ id, category_id, name, description, price_cents, photo_url, tag, options, allergens }) => ({ id, category_id, name, description, price_cents, photo_url, tag, options: parseOptions(options), allergens: allergens ?? "" })),
    plan: r.plan,
  };
  const table = mesa && /^[0-9]{1,3}$/.test(mesa) ? mesa : undefined;

  return (
    <>
      <link rel="stylesheet" href={THEME_META[theme].fonts} precedence="fonts" />
      <link rel="stylesheet" href={baseCss()} precedence="base" />
      <link rel="stylesheet" href={themeCss(theme)} precedence="theme" />
      <link rel="preload" as="script" href={engineJs()} />
      <link rel="preload" as="script" href={themeJs(theme)} />
      <ThemeMount theme={theme} data={data} table={table} preview={isPreview} lang={isPreview ? "pt" : guestLang(await headers())} />
      {isDemo && <DemoBack lang={lang} />}
    </>
  );
}
