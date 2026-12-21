-- =====================================================================
-- Rango · esquema de base de datos (Supabase / Postgres) · fase 1
-- Correr completo en Supabase > SQL Editor. Se puede correr más de una vez.
-- Después correr supabase/seed.sql para cargar el restaurante demo.
--
-- Seguridad:
--   - Cada tabla de negocio tiene restaurant_id y RLS.
--   - El público solo LEE restaurantes activos y su cardápio disponible.
--   - Los miembros (dueño/gerente) editan solo su restaurante.
--   - Los administradores de la plataforma (platform_admins) ven y crean todo.
--   - Las métricas entran solo por la función track_event (no hay insert directo).
-- =====================================================================

-- Funciones de permisos en un esquema que la API no publica (no se pueden llamar por /rest/v1/rpc)
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- ---------------------------------------------------------------------
-- Administradores de Rango (nosotros)
-- ---------------------------------------------------------------------
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------
-- Restaurantes
-- ---------------------------------------------------------------------
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name text not null check (char_length(name) between 1 and 80),
  initials text not null default '' check (char_length(initials) <= 3),
  tagline text not null default '' check (char_length(tagline) <= 140),
  theme text not null default 'boteco' check (theme in ('boteco', 'tropical', 'gala', 'madrugada')),
  plan text not null default 'cardapio' check (plan in ('cardapio', 'garcom')),
  status text not null default 'trial' check (status in ('trial', 'active', 'past_due', 'canceled')),
  review_url text not null default '',
  instagram text not null default '',
  wifi_ssid text not null default '',
  wifi_password text not null default '',
  logo_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.restaurants enable row level security;

-- ---------------------------------------------------------------------
-- Miembros del equipo de cada restaurante
-- ---------------------------------------------------------------------
create table if not exists public.members (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'manager', 'waiter', 'kitchen', 'cashier')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);
alter table public.members enable row level security;

create or replace function private.is_member(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where restaurant_id = rid and user_id = (select auth.uid()))
      or private.is_platform_admin();
$$;

create or replace function private.can_edit(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where restaurant_id = rid and user_id = (select auth.uid()) and role in ('owner', 'manager'))
      or private.is_platform_admin();
$$;

-- ---------------------------------------------------------------------
-- Cardápio
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists categories_restaurant_idx on public.categories (restaurant_id, position);
alter table public.categories enable row level security;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  price_cents integer not null default 0 check (price_cents >= 0 and price_cents <= 10000000),
  photo_url text not null default '',
  tag text not null default '' check (char_length(tag) <= 24),
  available boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_restaurant_idx on public.products (restaurant_id, category_id, position);
alter table public.products enable row level security;

-- ---------------------------------------------------------------------
-- Métricas (escaneos, clics en avaliar, Wi-Fi copiado, cardápio abierto)
-- ---------------------------------------------------------------------
create table if not exists public.events (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  type text not null check (type in ('scan', 'review_click', 'wifi_copy', 'menu_open')),
  created_at timestamptz not null default now()
);
create index if not exists events_restaurant_idx on public.events (restaurant_id, created_at desc);
alter table public.events enable row level security;

/** registra un evento público. Freno simple: como máximo 600 eventos por restaurante por minuto. */
create or replace function public.track_event(p_slug text, p_type text)
returns void language plpgsql security definer set search_path = '' as $$
declare rid uuid; recent int;
begin
  if p_type not in ('scan', 'review_click', 'wifi_copy', 'menu_open') then return; end if;
  select id into rid from public.restaurants where slug = p_slug and status in ('trial', 'active');
  if rid is null then return; end if;
  select count(*) into recent from public.events where restaurant_id = rid and created_at > now() - interval '1 minute';
  if recent >= 600 then return; end if;
  insert into public.events (restaurant_id, type) values (rid, p_type);
end $$;
revoke all on function public.track_event(text, text) from public;
grant execute on function public.track_event(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------
drop policy if exists "publico ve restaurantes activos" on public.restaurants;
create policy "publico ve restaurantes activos" on public.restaurants for select
  using (status in ('trial', 'active') or private.is_member(id));
drop policy if exists "equipo edita su restaurante" on public.restaurants;
create policy "equipo edita su restaurante" on public.restaurants for update
  using (private.can_edit(id)) with check (private.can_edit(id));
drop policy if exists "admin crea restaurantes" on public.restaurants;
create policy "admin crea restaurantes" on public.restaurants for insert with check (private.is_platform_admin());
drop policy if exists "admin borra restaurantes" on public.restaurants;
create policy "admin borra restaurantes" on public.restaurants for delete using (private.is_platform_admin());

drop policy if exists "miembro ve su equipo" on public.members;
create policy "miembro ve su equipo" on public.members for select using (user_id = (select auth.uid()) or private.is_member(restaurant_id));
drop policy if exists "admin maneja equipos" on public.members;
drop policy if exists "admin agrega equipo" on public.members;
create policy "admin agrega equipo" on public.members for insert with check (private.is_platform_admin());
drop policy if exists "admin cambia equipo" on public.members;
create policy "admin cambia equipo" on public.members for update using (private.is_platform_admin()) with check (private.is_platform_admin());
drop policy if exists "admin saca equipo" on public.members;
create policy "admin saca equipo" on public.members for delete using (private.is_platform_admin());

drop policy if exists "admin se ve" on public.platform_admins;
create policy "admin se ve" on public.platform_admins for select using (user_id = (select auth.uid()));

drop policy if exists "publico ve categorias" on public.categories;
create policy "publico ve categorias" on public.categories for select
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.status in ('trial', 'active') or private.is_member(r.id))));
drop policy if exists "equipo edita categorias" on public.categories;
drop policy if exists "equipo crea categorias" on public.categories;
create policy "equipo crea categorias" on public.categories for insert with check (private.can_edit(restaurant_id));
drop policy if exists "equipo cambia categorias" on public.categories;
create policy "equipo cambia categorias" on public.categories for update using (private.can_edit(restaurant_id)) with check (private.can_edit(restaurant_id));
drop policy if exists "equipo borra categorias" on public.categories;
create policy "equipo borra categorias" on public.categories for delete using (private.can_edit(restaurant_id));

drop policy if exists "publico ve productos disponibles" on public.products;
create policy "publico ve productos disponibles" on public.products for select
  using ((available and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status in ('trial', 'active'))) or private.is_member(restaurant_id));
drop policy if exists "equipo edita productos" on public.products;
drop policy if exists "equipo crea productos" on public.products;
create policy "equipo crea productos" on public.products for insert with check (private.can_edit(restaurant_id));
drop policy if exists "equipo cambia productos" on public.products;
create policy "equipo cambia productos" on public.products for update using (private.can_edit(restaurant_id)) with check (private.can_edit(restaurant_id));
drop policy if exists "equipo borra productos" on public.products;
create policy "equipo borra productos" on public.products for delete using (private.can_edit(restaurant_id));

drop policy if exists "equipo ve metricas" on public.events;
create policy "equipo ve metricas" on public.events for select using (private.is_member(restaurant_id));

-- la categoría de un producto tiene que ser del mismo restaurante
create or replace function public.check_product_category()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.categories c where c.id = new.category_id and c.restaurant_id = new.restaurant_id) then
    raise exception 'categoria de outro restaurante';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists products_category_check on public.products;
create trigger products_category_check before insert or update on public.products
  for each row execute function public.check_product_category();

-- ---------------------------------------------------------------------
-- Fotos del cardápio: bucket público "menu", carpeta = id del restaurante
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('menu', 'menu', true) on conflict (id) do nothing;

drop policy if exists "equipo sube fotos" on storage.objects;
create policy "equipo sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu' and private.can_edit(((storage.foldername(name))[1])::uuid));
drop policy if exists "equipo borra fotos" on storage.objects;
create policy "equipo borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'menu' and private.can_edit(((storage.foldername(name))[1])::uuid));

-- ---------------------------------------------------------------------
-- Permisos de las funciones privadas (las usan las políticas, no la API)
-- ---------------------------------------------------------------------
revoke all on function private.is_platform_admin(), private.is_member(uuid), private.can_edit(uuid) from public;
grant execute on function private.is_platform_admin(), private.is_member(uuid), private.can_edit(uuid) to anon, authenticated;

-- versiones anteriores de estas funciones en public (instalaciones viejas)
drop function if exists public.can_edit(uuid);
drop function if exists public.is_member(uuid);
drop function if exists public.is_platform_admin();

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

-- =====================================================================
-- Fase 3 (vencimiento de la prueba): contenido de supabase/fase3-teste.sql
-- =====================================================================

alter table public.restaurants add column if not exists trial_ends_at timestamptz;
alter table public.restaurants alter column trial_ends_at set default (now() + interval '14 days');

update public.restaurants
   set trial_ends_at = greatest(created_at, now()) + interval '14 days'
 where status = 'trial' and trial_ends_at is null
   and id <> '00000000-0000-4000-8000-000000000001';

update public.restaurants set status = 'active', trial_ends_at = null
 where id = '00000000-0000-4000-8000-000000000001';

create or replace function private.restaurant_open(p_status text, p_trial_ends timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select p_status = 'active' or (p_status = 'trial' and (p_trial_ends is null or p_trial_ends > now()));
$$;
revoke all on function private.restaurant_open(text, timestamptz) from public;
grant execute on function private.restaurant_open(text, timestamptz) to anon, authenticated, service_role;

-- métricas públicas: solo de restaurantes abiertos
create or replace function public.track_event(p_slug text, p_type text)
returns void language plpgsql security definer set search_path = '' as $$
declare rid uuid; recent int;
begin
  if p_type not in ('scan', 'review_click', 'wifi_copy', 'menu_open') then return; end if;
  select id into rid from public.restaurants where slug = p_slug and private.restaurant_open(status, trial_ends_at);
  if rid is null then return; end if;
  select count(*) into recent from public.events where restaurant_id = rid and created_at > now() - interval '1 minute';
  if recent >= 600 then return; end if;
  insert into public.events (restaurant_id, type) values (rid, p_type);
end $$;
revoke all on function public.track_event(text, text) from public;
grant execute on function public.track_event(text, text) to anon, authenticated;

-- lo que ve el público
drop policy if exists "publico ve restaurantes activos" on public.restaurants;
create policy "publico ve restaurantes activos" on public.restaurants for select
  using (private.restaurant_open(status, trial_ends_at) or private.is_member(id));

drop policy if exists "publico ve categorias" on public.categories;
create policy "publico ve categorias" on public.categories for select
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and (private.restaurant_open(r.status, r.trial_ends_at) or private.is_member(r.id))));

drop policy if exists "publico ve productos disponibles" on public.products;
create policy "publico ve productos disponibles" on public.products for select
  using ((available and exists (select 1 from public.restaurants r where r.id = restaurant_id and private.restaurant_open(r.status, r.trial_ends_at))) or private.is_member(restaurant_id));

-- plan, estado y prueba: solo el superadmin o el servidor
create or replace function private.protect_billing()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and not private.is_platform_admin()
     and (new.plan is distinct from old.plan
          or new.status is distinct from old.status
          or new.trial_ends_at is distinct from old.trial_ends_at
          or new.slug is distinct from old.slug) then
    raise exception 'Somente a equipe Rango pode mudar plano, status ou período de teste.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists restaurants_protect_billing on public.restaurants;
create trigger restaurants_protect_billing before update on public.restaurants
  for each row execute function private.protect_billing();
-- Fase 4 · acceso: links de un solo uso (invitación del dueño y recuperar contraseña)
-- Solo el servidor los lee y escribe (clave de servicio, ver src/lib/access.ts). Se guarda el hash del token, nunca el token.
create table if not exists public.access_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('invite', 'reset')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists access_links_user_idx on public.access_links (user_id, created_at desc);

-- RLS activo y sin políticas: nadie con la clave pública puede verlos
alter table public.access_links enable row level security;
revoke all on public.access_links from anon, authenticated;

-- =====================================================================
-- Rango · fase 5 · adicionales, Pix, pedido seguro y métricas
-- Correr ANTES de publicar la versión nueva. Solo agrega cosas: la versión anterior sigue andando.
-- Se puede correr más de una vez.
-- =====================================================================

-- el servidor (clave de servicio) también pasa por el control de plan y estado al guardar un restaurante:
-- sin esto, guardar desde /admin o cambiar taxa/Pix da "permission denied for schema private"
grant usage on schema private to service_role;
grant execute on function private.is_platform_admin(), private.is_member(uuid), private.can_edit(uuid) to service_role;

-- cobro por Pix y cómo se acepta el pedido del QR
alter table public.restaurants add column if not exists pix_key text not null default '' check (char_length(pix_key) <= 77);
alter table public.restaurants add column if not exists pix_name text not null default '' check (char_length(pix_name) <= 25);
alter table public.restaurants add column if not exists pix_city text not null default '' check (char_length(pix_city) <= 15);
alter table public.restaurants add column if not exists guest_orders text not null default 'always' check (guest_orders in ('always', 'open_table'));
-- la app da 7 días de prueba (src/lib/billing.ts); el valor por defecto de la base decía 14
alter table public.restaurants alter column trial_ends_at set default (now() + interval '7 days');

-- adicionales y punto de la carne: [{ id, name, min, max, items: [{ id, name, price_cents }] }]
alter table public.products add column if not exists options jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists allergens text not null default '' check (char_length(allergens) <= 120);
-- lo elegido queda copiado en el ítem, igual que el nombre y el precio
alter table public.order_items add column if not exists options text not null default '' check (char_length(options) <= 300);

-- mesa abierta por un llamado del QR y todavía sin confirmar por el equipo (guest_orders = 'open_table')
alter table public.table_sessions add column if not exists guest_ok boolean not null default true;

-- el mismo envío repetido (doble toque, reintento sin señal) no crea dos pedidos
alter table public.orders add column if not exists client_ref text check (char_length(client_ref) between 8 and 64);
create unique index if not exists orders_client_ref on public.orders (restaurant_id, client_ref) where client_ref is not null;

-- pedido + ítems en una sola operación: o entra completo o no entra. Devuelve true si es nuevo.
create or replace function public.place_order(p_order jsonb, p_items jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  insert into public.orders (id, restaurant_id, session_id, tab_id, source, created_by, client_ref)
  values ((p_order->>'id')::uuid, (p_order->>'restaurant_id')::uuid, (p_order->>'session_id')::uuid, (p_order->>'tab_id')::uuid,
          p_order->>'source', (p_order->>'created_by')::uuid, p_order->>'client_ref')
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  insert into public.order_items (restaurant_id, order_id, session_id, tab_id, product_id, name, qty, unit_price_cents, notes, options, station_id)
  select (p_order->>'restaurant_id')::uuid, (p_order->>'id')::uuid, (p_order->>'session_id')::uuid, (p_order->>'tab_id')::uuid,
         (i->>'product_id')::uuid, i->>'name', (i->>'qty')::int, (i->>'unit_price_cents')::int, coalesce(i->>'notes', ''), coalesce(i->>'options', ''), (i->>'station_id')::uuid
  from jsonb_array_elements(p_items) i;
  return true;
end $$;
revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb) to service_role;

-- métricas ya sumadas por día de Brasil (antes se bajaban fila por fila y se cortaba en 1000)
create or replace function public.event_stats(p_restaurant uuid, p_since timestamptz)
returns table (day text, type text, total bigint) language sql stable security invoker set search_path = '' as $$
  select to_char(e.created_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), e.type, count(*)
  from public.events e where e.restaurant_id = p_restaurant and e.created_at >= p_since group by 1, 2;
$$;
revoke all on function public.event_stats(uuid, timestamptz) from public, anon;
grant execute on function public.event_stats(uuid, timestamptz) to authenticated, service_role;

-- =====================================================================
-- Rango · fase 5b · cierra la lectura pública de datos de los restaurantes
-- Correr DESPUÉS de publicar la versión nueva (la anterior lee estas tablas con la clave pública
-- y se quedaría sin cardápio). Se puede correr más de una vez.
--
-- Antes cualquiera con la clave pública podía listar todos los restaurantes con la clave de su Wi-Fi.
-- Ahora la página pública la arma el servidor, que solo lee el restaurante que se pidió.
-- =====================================================================
drop policy if exists "publico ve restaurantes activos" on public.restaurants;
drop policy if exists "miembro ve su restaurante" on public.restaurants;
create policy "miembro ve su restaurante" on public.restaurants for select to authenticated using (private.is_member(id));

drop policy if exists "publico ve categorias" on public.categories;
drop policy if exists "miembro ve categorias" on public.categories;
create policy "miembro ve categorias" on public.categories for select to authenticated using (private.is_member(restaurant_id));

drop policy if exists "publico ve productos disponibles" on public.products;
drop policy if exists "miembro ve productos" on public.products;
create policy "miembro ve productos" on public.products for select to authenticated using (private.is_member(restaurant_id));
