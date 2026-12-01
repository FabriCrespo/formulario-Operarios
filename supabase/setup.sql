-- Ejecutar una vez en Supabase: SQL Editor -> New query -> pegar -> Run

create table if not exists public.personal (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 3 and 120),
  edad int not null check (edad between 16 and 90),
  celular text not null check (char_length(celular) between 7 and 30),
  direccion text not null check (char_length(direccion) between 1 and 500),
  latitud double precision not null check (latitud between -90 and 90),
  longitud double precision not null check (longitud between -180 and 180),
  referencia text not null check (char_length(referencia) between 1 and 500),
  contacto_nombre text not null check (char_length(contacto_nombre) between 2 and 120),
  contacto_telefono text not null check (char_length(contacto_telefono) between 7 and 30),
  habilidades text not null default '',
  ci_frente text not null,
  ci_reverso text
);

-- Los operarios (anon) solo pueden INSERTAR. Nadie puede leer, editar ni borrar desde la web.
alter table public.personal enable row level security;
grant insert on public.personal to anon;
drop policy if exists "anon inserta" on public.personal;
create policy "anon inserta" on public.personal for insert to anon with check (true);

-- Bucket privado para las fotos del carnet (solo JPG, maximo 5 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('carnets', 'carnets', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "anon sube carnets" on storage.objects;
create policy "anon sube carnets" on storage.objects for insert to anon with check (bucket_id = 'carnets');
