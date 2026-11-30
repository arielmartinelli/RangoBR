import { requireRestaurant } from "@/lib/auth";
import { InfoForm } from "./info-form";

export default async function LinksPage() {
  const { restaurant: r } = await requireRestaurant();
  return <InfoForm r={{ name: r.name, initials: r.initials, tagline: r.tagline, review_url: r.review_url, instagram: r.instagram, wifi_ssid: r.wifi_ssid, wifi_password: r.wifi_password }} />;
}
