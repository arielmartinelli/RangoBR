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
