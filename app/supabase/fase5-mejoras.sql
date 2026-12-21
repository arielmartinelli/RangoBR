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
