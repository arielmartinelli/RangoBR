/**
 * Datos del restaurante demo. Se usan:
 *  - en modo demo (sin Supabase configurado), como base de datos inicial;
 *  - para generar supabase/seed.sql (npm run seed:sql).
 * Las fotos viven en public/demo/.
 */
import type { OptionGroup } from "../options";
import type { DemoDB } from "./types";

const R1 = "00000000-0000-4000-8000-000000000001";
const C = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
const P = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`;
const SEC = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, "0")}`;
const ST = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, "0")}`;
const T = (n: number) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, "0")}`;
/** el QR de la mesa N del demo: /boteco-da-vila/m/demo-mesa-N */
export const demoTableToken = (n: number) => `demo-mesa-${n}`;

export const DEMO_RESTAURANT_ID = R1;
export const DEMO_EMAIL = "dono@botecodavila.com.br";
export const DEMO_PASSWORD = "rango";
/** la equipe del demo entra con usuario + senha (carla, diego, cozinha, caixa) */
export const DEMO_PIN = "123456";

export function demoSeed(): DemoDB {
  const now = new Date().toISOString();
  // Rango Garçom: dos telas de preparo, dos praças y 12 mesas
  const stations = [{ id: ST(1), name: "Cozinha" }, { id: ST(2), name: "Bar" }];
  const sectors = [{ id: SEC(1), name: "Salão" }, { id: SEC(2), name: "Varanda" }];
  const cats = [
    { id: C(1), name: "Petiscos", station_id: ST(1) },
    { id: C(2), name: "Pratos", station_id: ST(1) },
    { id: C(3), name: "Bebidas", station_id: ST(2) },
  ];
  const prods: [string, number, string, string, number, string, string][] = [
    // [id, categoria, nome, descrição, preço, foto, etiqueta]
    [P(1), 0, "Lula à dorê", "Anéis crocantes com limão e molho tártaro", 5800, "rabas", "Mais pedido"],
    [P(2), 0, "Batata com cheddar e bacon", "Porção generosa para dividir", 3900, "papas-cheddar", ""],
    [P(3), 0, "Tábua de frios", "Queijos, embutidos, azeitonas e pão de fermentação natural", 7900, "picada-tabla", ""],
    [P(4), 0, "Almôndegas ao sugo", "Seis unidades com parmesão e pão italiano", 4200, "albondigas", ""],
    [P(5), 1, "Frango com queijo e tomate seco", "Peito de frango grelhado, mozzarella de búfala e legumes", 7200, "milanesa-burrata", "Do chef"],
    [P(6), 1, "Pizza margherita", "Massa de longa fermentação, tomate e manjericão", 6400, "pizza", ""],
    [P(7), 1, "Sanduíche de filé", "Filé mignon, queijo, alface e tomate no pão francês", 4600, "lomito", ""],
    [P(8), 1, "Espaguete à bolonhesa", "Molho de carne cozido por seis horas", 5200, "spaghetti", ""],
    [P(9), 1, "Batata recheada com frango", "Frango desfiado, molhos da casa e salada de repolho", 4900, "papas-bondiola", ""],
    [P(10), 2, "Aperol spritz", "Aperol, espumante e laranja", 3400, "aperol", ""],
    [P(11), 2, "Gin tônica de frutas vermelhas", "Gin, tônica e frutas frescas", 3600, "gin-frutos", ""],
    [P(12), 2, "Limonada suíça", "Limão, leite condensado e muito gelo", 1600, "limonada", ""],
  ];
  const options: Record<string, OptionGroup[]> = {
    [P(7)]: [
      { id: "ponto", name: "Ponto da carne", min: 1, max: 1, items: [{ id: "mal", name: "Mal passado", price_cents: 0 }, { id: "ao", name: "Ao ponto", price_cents: 0 }, { id: "bem", name: "Bem passado", price_cents: 0 }] },
      { id: "extra", name: "Adicionais", min: 0, max: 3, items: [{ id: "bacon", name: "Bacon", price_cents: 700 }, { id: "ovo", name: "Ovo", price_cents: 400 }, { id: "queijo", name: "Queijo extra", price_cents: 600 }] },
    ],
  };
  const allergens: Record<string, string> = { [P(1)]: "glúten, moluscos, ovo", [P(6)]: "glúten, leite", [P(7)]: "glúten, leite", [P(8)]: "glúten", [P(12)]: "leite" };
  // métricas de ejemplo de los últimos 14 días, para que el painel no arranque vacío
  const events: DemoDB["events"] = [];
  const day = 24 * 3600 * 1000;
  for (let d = 13; d >= 1; d--) {
    const base = 120 + Math.round(Math.sin(d) * 30) + (d % 7 === 5 || d % 7 === 6 ? 70 : 0);
    const date = new Date(Date.now() - d * day);
    events.push({ restaurant_id: R1, day: new Date(date.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10), // día de Brasil
      scan: base, review_click: Math.round(base * 0.07), wifi_copy: Math.round(base * 0.3), menu_open: Math.round(base * 0.85) });
  }
  return {
    restaurants: [{
      id: R1, slug: "boteco-da-vila", name: "Boteco da Vila", initials: "BV",
      tagline: "Petiscos, chopp gelado e samba desde 1998", theme: "boteco", plan: "garcom", status: "trial", service_fee_pct: 10, assignment_mode: "rotation",
      review_url: "https://g.page/r/boteco-da-vila/review", instagram: "@botecodavila",
      wifi_ssid: "BotecoDaVila", wifi_password: "caipirinha2026", logo_url: "", created_at: now, updated_at: now,
    }],
    users: [
      { id: "demo-owner", email: DEMO_EMAIL, password: DEMO_PASSWORD, platform_admin: false },
      { id: "demo-admin", email: "admin@rango.app", password: DEMO_PASSWORD, platform_admin: true },
      { id: "demo-waiter-1", email: "carla@equipe.rango.app", password: DEMO_PIN, platform_admin: false },
      { id: "demo-waiter-2", email: "diego@equipe.rango.app", password: DEMO_PIN, platform_admin: false },
      { id: "demo-kitchen", email: "cozinha@equipe.rango.app", password: DEMO_PIN, platform_admin: false },
      { id: "demo-cashier", email: "caixa@equipe.rango.app", password: DEMO_PIN, platform_admin: false },
    ],
    members: [
      { restaurant_id: R1, user_id: "demo-owner", role: "owner", name: "Seu Zé", email: DEMO_EMAIL, on_shift: false, last_assigned_at: null },
      { restaurant_id: R1, user_id: "demo-waiter-1", role: "waiter", name: "Carla", email: "carla@equipe.rango.app", on_shift: true, last_assigned_at: null },
      { restaurant_id: R1, user_id: "demo-waiter-2", role: "waiter", name: "Diego", email: "diego@equipe.rango.app", on_shift: true, last_assigned_at: null },
      { restaurant_id: R1, user_id: "demo-kitchen", role: "kitchen", name: "Cozinha", email: "cozinha@equipe.rango.app", on_shift: false, last_assigned_at: null },
      { restaurant_id: R1, user_id: "demo-cashier", role: "cashier", name: "Caixa", email: "caixa@equipe.rango.app", on_shift: false, last_assigned_at: null },
    ],
    stations: stations.map((x, i) => ({ ...x, restaurant_id: R1, position: i })),
    sectors: sectors.map((x, i) => ({ ...x, restaurant_id: R1, position: i })),
    sector_waiters: [
      { restaurant_id: R1, sector_id: SEC(1), user_id: "demo-waiter-1" },
      { restaurant_id: R1, sector_id: SEC(2), user_id: "demo-waiter-2" },
    ],
    dining_tables: Array.from({ length: 12 }, (_, i) => ({
      id: T(i + 1), restaurant_id: R1, sector_id: i < 8 ? SEC(1) : SEC(2), label: String(i + 1), token: demoTableToken(i + 1), position: i,
    })),
    categories: cats.map((c, i) => ({ ...c, restaurant_id: R1, position: i })),
    products: prods.map(([id, ci, name, description, price_cents, img, tag], i) => ({
      id, restaurant_id: R1, category_id: cats[ci].id, name, description, price_cents,
      photo_url: `/demo/${img}.webp`, tag, available: id !== P(3), position: i, created_at: now, updated_at: now,
      options: options[id] ?? [], allergens: allergens[id] ?? "",
    })),
    events,
  };
}
