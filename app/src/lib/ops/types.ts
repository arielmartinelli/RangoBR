/**
 * Rango Garçom: mesas, comandas, pedidos, chamados e pagamentos.
 * Os preços são em centavos e se copiam no item na hora do pedido
 * (mudar o cardápio depois não altera pedidos antigos).
 */

export type Role = "owner" | "manager" | "waiter" | "kitchen" | "cashier";
export const ROLE_LABEL: Record<Role, string> = { owner: "Dono", manager: "Gerente", waiter: "Garçom", kitchen: "Cozinha / bar", cashier: "Recepção / caixa" };
export const STAFF_ROLES: Role[] = ["manager", "waiter", "kitchen", "cashier"];

export type Member = {
  restaurant_id: string;
  user_id: string;
  role: Role;
  name: string;
  email: string;
  on_shift: boolean;
  last_assigned_at: string | null;
};

/** praça do salão (Salão, Varanda, VIP…) */
export type Sector = { id: string; restaurant_id: string; name: string; position: number };
/** tela de preparo (Cozinha, Bar, Sobremesa…) */
export type Station = { id: string; restaurant_id: string; name: string; position: number };
export type SectorWaiter = { restaurant_id: string; sector_id: string; user_id: string };

export type DiningTable = {
  id: string;
  restaurant_id: string;
  sector_id: string | null;
  label: string;
  /** vai no QR da mesa: quem não tem o QR não consegue pedir nessa mesa */
  token: string;
  position: number;
};

/** uma mesa aberta, do primeiro pedido até fechar a conta */
export type TableSession = {
  id: string;
  restaurant_id: string;
  table_id: string;
  waiter_id: string | null;
  status: "open" | "closed";
  opened_at: string;
  closed_at: string | null;
  /** false: la abrió un llamado del QR y el equipo todavía no la confirmó */
  guest_ok?: boolean;
};

/** comanda individual dentro da mesa (pelo nome de quem pediu) */
export type Tab = { id: string; restaurant_id: string; session_id: string; label: string; created_at: string };

export type Order = {
  id: string;
  restaurant_id: string;
  session_id: string;
  tab_id: string | null;
  source: "customer" | "waiter";
  created_by: string | null;
  /** código del envío: si se repite, no se crea otro pedido */
  client_ref?: string | null;
  created_at: string;
};

export type ItemStatus = "queued" | "preparing" | "ready" | "delivered" | "canceled";
export type OrderItem = {
  id: string;
  restaurant_id: string;
  order_id: string;
  session_id: string;
  tab_id: string | null;
  product_id: string | null;
  name: string;
  qty: number;
  unit_price_cents: number;
  notes: string;
  /** adicionales elegidos, en texto */
  options?: string;
  station_id: string | null;
  status: ItemStatus;
  created_at: string;
  started_at: string | null;
  ready_at: string | null;
  delivered_at: string | null;
};

export type CallType = "waiter" | "bill";
export type ServiceCall = {
  id: string;
  restaurant_id: string;
  session_id: string;
  table_id: string;
  type: CallType;
  note: string;
  waiter_id: string | null;
  /** se ninguém atende em alguns minutos, o chamado vai para todos os garçons */
  escalated: boolean;
  status: "open" | "done";
  created_at: string;
  resolved_at: string | null;
};

export type PayMethod = "pix" | "card" | "cash";
export const PAY_LABEL: Record<PayMethod, string> = { pix: "Pix", card: "Cartão", cash: "Dinheiro" };
export type Payment = {
  id: string;
  restaurant_id: string;
  session_id: string;
  method: PayMethod;
  amount_cents: number;
  service_fee_cents: number;
  created_by: string | null;
  created_at: string;
};

export type PushSub = { id: string; restaurant_id: string; user_id: string; endpoint: string; p256dh: string; auth: string; created_at: string };

export type TableName =
  | "members" | "categories" | "products" | "restaurants"
  | "sectors" | "stations" | "sector_waiters" | "dining_tables"
  | "table_sessions" | "tabs" | "orders" | "order_items" | "service_calls" | "payments" | "push_subscriptions" | "access_links";
