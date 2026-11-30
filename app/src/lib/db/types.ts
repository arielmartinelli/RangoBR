export const THEMES = ["boteco", "tropical", "gala", "madrugada"] as const;
export type ThemeId = (typeof THEMES)[number];
export type Plan = "cardapio" | "garcom";
export type Status = "trial" | "active" | "past_due" | "canceled";
export type EventType = "scan" | "review_click" | "wifi_copy" | "menu_open";
export const EVENT_TYPES: EventType[] = ["scan", "review_click", "wifi_copy", "menu_open"];

export type Restaurant = {
  id: string;
  slug: string;
  name: string;
  initials: string;
  tagline: string;
  theme: ThemeId;
  plan: Plan;
  status: Status;
  review_url: string;
  instagram: string;
  wifi_ssid: string;
  wifi_password: string;
  logo_url: string;
  created_at: string;
  updated_at: string;
};

export type Category = { id: string; restaurant_id: string; name: string; position: number };

export type Product = {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description: string;
  price_cents: number;
  photo_url: string;
  tag: string;
  available: boolean;
  position: number;
  created_at: string;
  updated_at: string;
};

/** métricas agregadas por día */
export type DayStats = { day: string } & Record<EventType, number>;

export type SessionUser = { id: string; email: string; platformAdmin: boolean };

/** forma del archivo JSON del modo demo */
export type DemoDB = {
  restaurants: Restaurant[];
  users: { id: string; email: string; password: string; platform_admin: boolean }[];
  members: { restaurant_id: string; user_id: string; role: string }[];
  categories: Category[];
  products: Product[];
  events: ({ restaurant_id: string } & DayStats)[];
};

export type RestaurantUpdate = Partial<Pick<Restaurant, "name" | "initials" | "tagline" | "theme" | "review_url" | "instagram" | "wifi_ssid" | "wifi_password" | "logo_url">>;
export type ProductInput = Pick<Product, "category_id" | "name" | "description" | "price_cents" | "photo_url" | "tag" | "available">;
