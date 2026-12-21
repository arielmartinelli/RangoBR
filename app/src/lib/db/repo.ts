import { brDay } from "../time";
import type { AdminRestaurantUpdate, BillingUpdate, Category, DayStats, EventType, Product, ProductInput, Restaurant, RestaurantUpdate, SessionUser } from "./types";

/**
 * Todo el acceso a datos pasa por esta interfaz.
 * Hay dos implementaciones: Supabase (producción) y demo (archivo JSON local).
 * Los métodos del painel reciben el restaurante ya autorizado por lib/auth.
 */
export interface Repo {
  // público
  getRestaurantBySlug(slug: string): Promise<Restaurant | null>;
  getPublicMenu(restaurantId: string): Promise<{ categories: Category[]; products: Product[] }>;
  trackEvent(slug: string, type: EventType): Promise<void>;

  // sesión
  /** remember: "Manter conectado" (30 días) o solo hasta cerrar el navegador */
  signIn(email: string, password: string, remember?: boolean): Promise<SessionUser | null>;
  signOut(): Promise<void>;
  currentUser(): Promise<SessionUser | null>;
  restaurantsForUser(user: SessionUser): Promise<Restaurant[]>;

  // painel
  updateRestaurant(id: string, patch: RestaurantUpdate): Promise<void>;
  listCategories(restaurantId: string): Promise<Category[]>;
  createCategory(restaurantId: string, name: string): Promise<void>;
  renameCategory(restaurantId: string, id: string, name: string): Promise<void>;
  deleteCategory(restaurantId: string, id: string): Promise<void>;
  moveCategory(restaurantId: string, id: string, dir: -1 | 1): Promise<void>;
  listProducts(restaurantId: string): Promise<Product[]>;
  createProduct(restaurantId: string, input: ProductInput): Promise<void>;
  updateProduct(restaurantId: string, id: string, input: Partial<ProductInput>): Promise<void>;
  deleteProduct(restaurantId: string, id: string): Promise<void>;
  moveProduct(restaurantId: string, id: string, dir: -1 | 1): Promise<void>;
  /** nuevo orden de los ítems de una categoría (arrastrar y soltar) */
  sortProducts(restaurantId: string, ids: string[]): Promise<void>;
  uploadPhoto(restaurantId: string, file: File): Promise<string>;
  stats(restaurantId: string, days: number): Promise<DayStats[]>;

  // superadmin
  listAllRestaurants(): Promise<Restaurant[]>;
  /** crea el restaurante (prueba de 7 días) y el usuario dueño sin contraseña usable: entra por el link de invitación */
  createRestaurant(input: { slug: string; name: string; ownerEmail: string; ownerName: string; plan: Restaurant["plan"]; theme: Restaurant["theme"] }): Promise<{ restaurantId: string; ownerId: string; ownerIsNew: boolean }>;
  /** plan, estado y fin de la prueba (solo superadmin) */
  updateBilling(id: string, patch: BillingUpdate): Promise<void>;
  /** edición completa desde el superadmin; falla si la dirección (slug) ya la usa otro */
  adminUpdateRestaurant(id: string, patch: AdminRestaurantUpdate): Promise<void>;
  /** borra el restaurante con todo lo suyo (menú, mesas, pedidos, equipo, métricas y fotos). Las cuentas de usuario quedan. */
  deleteRestaurant(id: string): Promise<void>;
}

/** reordena una lista moviendo un elemento una posición; devuelve [id, nuevaPosición][] */
export function swapPositions<T extends { id: string; position: number }>(list: T[], id: string, dir: -1 | 1): [string, number][] {
  const sorted = [...list].sort((a, b) => a.position - b.position);
  const i = sorted.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sorted.length) return [];
  [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  return sorted.map((x, k) => [x.id, k] as [string, number]).filter(([xid, k]) => list.find((x) => x.id === xid)!.position !== k);
}

export function initialsOf(name: string) {
  return name.split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÀ-Ú]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || name.slice(0, 2).toUpperCase();
}

export function emptyDays(days: number): DayStats[] {
  const out: DayStats[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const day = brDay(Date.now() - d * 86400000);
    out.push({ day, scan: 0, review_click: 0, wifi_copy: 0, menu_open: 0 });
  }
  return out;
}
