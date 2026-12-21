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
