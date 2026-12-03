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
