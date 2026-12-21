import type { OptionGroup } from "../options";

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
  /** fin de la prueba gratis (status 'trial'). null = no vence. Ver lib/billing.ts */
  trial_ends_at?: string | null;
  review_url: string;
  instagram: string;
  wifi_ssid: string;
  wifi_password: string;
  logo_url: string;
  /** Rango Garçom: % de serviço sugerido na conta (0 = sem taxa) */
  service_fee_pct: number;
  /** Rango Garçom: como se escolhe o garçom de uma mesa */
  assignment_mode: "sector" | "rotation";
  /** clave Pix para cobrar (vacía = no se muestra el Pix) */
  pix_key?: string;
  pix_name?: string;
  pix_city?: string;
  /** 'open_table': el QR solo acepta pedidos si el equipo abrió la mesa (evita pedidos desde afuera) */
  guest_orders?: "always" | "open_table";
  created_at: string;
  updated_at: string;
};

/** station_id: para qué tela de cozinha/bar van os itens desta categoria (Rango Garçom) */
export type Category = { id: string; restaurant_id: string; name: string; position: number; station_id?: string | null };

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
  /** adicionales y punto de la carne, ver lib/options.ts */
  options?: OptionGroup[];
  /** "Glúten, leite…" */
  allergens?: string;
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
  members: { restaurant_id: string; user_id: string; role: string; name?: string; email?: string; on_shift?: boolean; last_assigned_at?: string | null }[];
  categories: Category[];
  products: Product[];
  events: ({ restaurant_id: string } & DayStats)[];
  /** tablas del Rango Garçom (mesas, pedidos, chamados…), ver lib/ops */
  [table: string]: unknown;
};

/** lo que solo el superadmin cambia: plan, estado y fin de la prueba */
export type BillingUpdate = Partial<Pick<Restaurant, "plan" | "status" | "trial_ends_at">>;
/** lo que el superadmin puede cambiar de un restaurante (incluye dirección, plan y estado) */
export type AdminRestaurantUpdate = Partial<Pick<Restaurant, "name" | "initials" | "tagline" | "theme" | "slug" | "plan" | "status" | "trial_ends_at">>;

export type RestaurantUpdate = Partial<Pick<Restaurant, "service_fee_pct" | "assignment_mode" | "pix_key" | "pix_name" | "pix_city" | "guest_orders" | "name" | "initials" | "tagline" | "theme" | "review_url" | "instagram" | "wifi_ssid" | "wifi_password" | "logo_url">>;
export type ProductInput = Pick<Product, "category_id" | "name" | "description" | "price_cents" | "photo_url" | "tag" | "available" | "options" | "allergens">;
