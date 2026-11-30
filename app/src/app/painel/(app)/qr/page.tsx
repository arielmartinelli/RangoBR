import { headers } from "next/headers";
import { requireRestaurant } from "@/lib/auth";
import { THEME_META } from "@/lib/themes";
import { QrTools } from "./qr-tools";

export default async function QrPage() {
  const { restaurant } = await requireRestaurant();
  // dirección pública: la variable de entorno manda; si no está, la del navegador actual
  const h = await headers();
  const base = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <QrTools
      url={`${base.replace(/\/$/, "")}/${restaurant.slug}`}
      name={restaurant.name}
      tagline={restaurant.tagline}
      accent={THEME_META[restaurant.theme].accent}
      hasReview={Boolean(restaurant.review_url)}
      hasWifi={Boolean(restaurant.wifi_ssid)}
    />
  );
}
