-- Documentos personales y de la familia (docs/superpowers/specs/2026-12-05-documentos-y-hoy-design.md).
-- Solo el titular: no hay política de lectura para lectoras (Ana no ve pasaportes ni números).
-- Los archivos viven en el bucket privado `documentos`, en la carpeta `<user_id>/<documento_id>/`.

create table public.personas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  nombre      text not null check (length(btrim(nombre)) > 0),
  parentesco  text not null default 'otro' check (parentesco in ('yo', 'pareja', 'hijo', 'hija', 'otro')),
  nacimiento  date,
  orden       integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);

-- `datos`: números o claves extra del documento, en orden: [{"etiqueta": "Clave de elector", "valor": "…"}].
-- `archivos`: rutas en el bucket `documentos`, en orden (frente, reverso, páginas).
-- `fijado`: sale en la portada «Hoy» para copiar el número con un clic.
create table public.documentos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  persona_id  uuid not null,
  tipo        text not null check (tipo in ('pasaporte', 'visa', 'esta', 'eta', 'global_entry', 'ine', 'licencia',
                'curp', 'rfc', 'nss', 'acta_nacimiento', 'residencia', 'seguro_medico', 'cartilla_vacunacion',
                'cedula_profesional', 'viajero_frecuente', 'otro')),
  nombre      text,
  numero      text,
  pais        text,
  emitido     date,
  vence       date,
  datos       jsonb not null default '[]'::jsonb check (jsonb_typeof(datos) = 'array'),
  notas       text,
  archivos    text[] not null default '{}',
  fijado      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (persona_id, user_id) references public.personas (id, user_id) on delete cascade,
  constraint documentos_fechas check (emitido is null or vence is null or emitido <= vence)
  -- Las rutas de `archivos` no se validan aquí: las políticas del bucket solo dejan leer la carpeta propia.
);

create index idx_personas_user on public.personas (user_id);
create index idx_documentos_user on public.documentos (user_id);
create index idx_documentos_persona on public.documentos (persona_id);

create trigger update_personas_updated_at before update on public.personas
  for each row execute function public.update_updated_at_column();
create trigger update_documentos_updated_at before update on public.documentos
  for each row execute function public.update_updated_at_column();

-- personas
revoke all on public.personas from anon;
grant select, insert, update, delete on public.personas to authenticated;
grant all on public.personas to service_role;
alter table public.personas enable row level security;
create policy "Dueño" on public.personas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.personas as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.personas as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.personas as restrictive for delete to authenticated using (not public.es_lector());

-- documentos
revoke all on public.documentos from anon;
grant select, insert, update, delete on public.documentos to authenticated;
grant all on public.documentos to service_role;
alter table public.documentos enable row level security;
create policy "Dueño" on public.documentos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.documentos as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.documentos as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.documentos as restrictive for delete to authenticated using (not public.es_lector());

-- Bucket privado: 10 MB por archivo; fotos ya encuadradas (JPEG) o PDF tal cual.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 10485760, array['image/jpeg', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuario, solo su carpeta. Las lectoras, nada.
create policy "Documentos: leer lo propio" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.es_lector());
create policy "Documentos: subir lo propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.es_lector());
create policy "Documentos: cambiar lo propio" on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.es_lector())
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.es_lector());
create policy "Documentos: borrar lo propio" on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.es_lector());
