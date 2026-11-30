import { requireRestaurant } from "@/lib/auth";
import { THEMES } from "@/lib/db/types";
import { THEME_META } from "@/lib/themes";
import { ThemePicker } from "./theme-picker";

export default async function AparenciaPage() {
  const { restaurant } = await requireRestaurant();
  const themes = THEMES.map((id) => ({ id, ...THEME_META[id] }));
  return <ThemePicker current={restaurant.theme} slug={restaurant.slug} themes={themes} />;
}
