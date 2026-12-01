-- =====================================================================
-- Rango · fase 2 · Rango Garçom: mesas, comandas, pedidos, chamados, caixa
-- Correr después de schema.sql (también está incluido al final de schema.sql). Se puede correr más de una vez.
--
-- Seguridad:
--   - El cliente de la mesa NO tiene cuenta: todo lo que hace entra por el servidor
--     (rutas /api/mesa), que valida el token del QR de esa mesa.
--   - El equipo (garçom, cozinha, caixa) también escribe por el servidor, que verifica su rol.
--     Por eso estas tablas no tienen políticas de escritura: solo el servidor (clave de servicio) escribe.
--   - Los miembros del restaurante pueden LEER (para las pantallas en vivo con Realtime).
-- =====================================================================

alter table public.restaurants add column if not exists service_fee_pct integer not null default 10 check (service_fee_pct between 0 and 20);
alter table public.restaurants add column if not exists assignment_mode text not null default 'rotation' check (assignment_mode in ('sector', 'rotation'));

alter table public.members add column if not exists name text not null default '' check (char_length(name) <= 40);
alter table public.members add column if not exists email text not null default '';
alter table public.members add column if not exists on_shift boolean not null default false;
alter table public.members add column if not exists last_assigned_at timestamptz;

-- telas de preparo (Cozinha, Bar…)
create table if not exists public.stations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists stations_restaurant_idx on public.stations (restaurant_id, position);
alter table public.stations enable row level security;

alter table public.categories add column if not exists station_id uuid references public.stations (id) on delete set null;
create index if not exists categories_station_idx on public.categories (station_id);

-- praças del salón
create table if not exists public.sectors (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists sectors_restaurant_idx on public.sectors (restaurant_id, position);
alter table public.sectors enable row level security;

create table if not exists public.sector_waiters (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  sector_id uuid not null references public.sectors (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (sector_id, user_id)
);
create index if not exists sector_waiters_restaurant_idx on public.sector_waiters (restaurant_id);
create index if not exists sector_waiters_user_idx on public.sector_waiters (user_id);
alter table public.sector_waiters enable row level security;

-- mesas: el token va en el QR (sin él no se puede pedir en esa mesa)
create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  sector_id uuid references public.sectors (id) on delete set null,
  label text not null check (char_length(label) between 1 and 12),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{6,40}$'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (restaurant_id, label)
);
create index if not exists dining_tables_sector_idx on public.dining_tables (sector_id);
alter table public.dining_tables enable row level security;

-- una mesa abierta, del primer pedido hasta fechar a conta
create table if not exists public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  table_id uuid not null references public.dining_tables (id) on delete cascade,
  waiter_id uuid references auth.users (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index if not exists table_sessions_one_open on public.table_sessions (table_id) where status = 'open';
create index if not exists table_sessions_table_idx on public.table_sessions (table_id);
create index if not exists table_sessions_restaurant_idx on public.table_sessions (restaurant_id, status);
create index if not exists table_sessions_waiter_idx on public.table_sessions (waiter_id);
alter table public.table_sessions enable row level security;

-- comanda individual (por nombre) dentro de la mesa
create table if not exists public.tabs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 30),
  created_at timestamptz not null default now()
);
create index if not exists tabs_session_idx on public.tabs (session_id);
create index if not exists tabs_restaurant_idx on public.tabs (restaurant_id);
alter table public.tabs enable row level security;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  tab_id uuid references public.tabs (id) on delete set null,
  source text not null default 'customer' check (source in ('customer', 'waiter')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists orders_session_idx on public.orders (session_id, created_at);
create index if not exists orders_restaurant_idx on public.orders (restaurant_id);
create index if not exists orders_tab_idx on public.orders (tab_id);
create index if not exists orders_created_by_idx on public.orders (created_by);
alter table public.orders enable row level security;

-- el precio se copia al ítem: cambiar el cardápio no altera pedidos viejos
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  tab_id uuid references public.tabs (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  qty integer not null check (qty between 1 and 99),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  notes text not null default '' check (char_length(notes) <= 140),
  station_id uuid references public.stations (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'preparing', 'ready', 'delivered', 'canceled')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz
);
create index if not exists order_items_session_idx on public.order_items (session_id, created_at);
create index if not exists order_items_restaurant_idx on public.order_items (restaurant_id, status);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_tab_idx on public.order_items (tab_id);
create index if not exists order_items_product_idx on public.order_items (product_id);
create index if not exists order_items_station_idx on public.order_items (station_id);
alter table public.order_items enable row level security;

-- chamar garçom / pedir a conta
create table if not exists public.service_calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  table_id uuid not null references public.dining_tables (id) on delete cascade,
  type text not null check (type in ('waiter', 'bill')),
  note text not null default '' check (char_length(note) <= 120),
  waiter_id uuid references auth.users (id) on delete set null,
  escalated boolean not null default false,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists service_calls_restaurant_idx on public.service_calls (restaurant_id, status);
create index if not exists service_calls_session_idx on public.service_calls (session_id);
create index if not exists service_calls_table_idx on public.service_calls (table_id);
create index if not exists service_calls_waiter_idx on public.service_calls (waiter_id);
alter table public.service_calls enable row level security;

-- cobro manual (Pix, cartão, dinheiro) registrado por el caixa o el garçom
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  session_id uuid not null references public.table_sessions (id) on delete cascade,
  method text not null check (method in ('pix', 'card', 'cash')),
  amount_cents integer not null check (amount_cents > 0),
  service_fee_cents integer not null default 0 check (service_fee_cents >= 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payments_session_idx on public.payments (session_id);
create index if not exists payments_restaurant_idx on public.payments (restaurant_id, created_at);
create index if not exists payments_created_by_idx on public.payments (created_by);
alter table public.payments enable row level security;

-- celulares del equipo que reciben avisos (Web Push)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (restaurant_id, user_id);
create index if not exists push_subscriptions_user_only_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

-- lectura para el equipo del restaurante (las pantallas en vivo escuchan estos cambios)
do $$
declare t text;
begin
  foreach t in array array['stations', 'sectors', 'sector_waiters', 'dining_tables', 'table_sessions', 'tabs', 'orders', 'order_items', 'service_calls', 'payments'] loop
    execute format('drop policy if exists "equipo ve %1$s" on public.%1$I', t);
    execute format('create policy "equipo ve %1$s" on public.%1$I for select to authenticated using (private.is_member(restaurant_id))', t);
  end loop;
end $$;
drop policy if exists "cada uno ve sus avisos" on public.push_subscriptions;
create policy "cada uno ve sus avisos" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));

-- Realtime: los cambios de pedidos, chamados y mesas llegan al instante a las pantallas
do $$
declare t text;
begin
  foreach t in array array['order_items', 'service_calls', 'table_sessions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
