-- =====================================================================
-- Rango · Fase 3: vencimiento de la prueba gratis + protección de plan/estado
-- Se puede correr más de una vez. No borra datos.
--
--  1. restaurants.trial_ends_at: fin de la prueba (14 días desde el alta).
--     Los restaurantes que ya están en prueba reciben 14 días desde hoy.
--     El restaurante demo pasa a 'active' para que nunca venza.
--  2. private.restaurant_open(): la misma regla que src/lib/billing.ts (isOpen).
--     El público (QR, cardápio, métricas) solo ve restaurantes abiertos.
--  3. Un dueño o gerente ya no puede cambiarse plan, estado ni fecha de la prueba
--     desde la API de Supabase: solo el superadmin o el servidor (service role).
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
