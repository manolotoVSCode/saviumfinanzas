-- Permisos de 20261205120000_documentos.sql. SOLO en un Postgres local y vacío:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/documentos_rls.sql
-- Monta un esquema mínimo (incluido storage), aplica la migración real y comprueba cada caso. Nunca contra Supabase.
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create table public.lectores (propietario_id uuid, lector_id uuid);
grant select on public.lectores to authenticated;
create function public.update_updated_at_column() returns trigger language plpgsql as
  $$ begin new.updated_at = now(); return new; end $$;
create function public.es_lector() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.lectores where lector_id = (select auth.uid())) $$;
-- Storage mínimo: lo que usan las políticas.
create schema storage;
grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant select, insert, update, delete on storage.objects to authenticated;
alter table storage.objects enable row level security;

\ir ../migrations/20261205120000_documentos.sql

\set dueno  '00000000-0000-0000-0000-000000000001'
\set amigo  '00000000-0000-0000-0000-000000000002'
\set lectora '00000000-0000-0000-0000-000000000003'
insert into auth.users values (:'dueno'), (:'amigo'), (:'lectora');
insert into public.lectores values (:'dueno', :'lectora');

create function public.espera_error(consulta text, caso text) returns void language plpgsql as $$
begin
  begin execute consulta; exception when others then return; end;
  raise exception 'Debía fallar: %', caso;
end $$;
create function public.espera(valor boolean, caso text) returns void language plpgsql as $$
begin if valor is not true then raise exception 'Falla: %', caso; end if; end $$;
grant execute on function public.espera_error(text, text), public.espera(boolean, text) to anon, authenticated;

select public.espera((select not public and file_size_limit = 10485760 from storage.buckets where id = 'documentos'), 'bucket privado de 10 MB');

-- Dueño: crea personas, documentos y archivos en su carpeta.
set prueba.uid = '00000000-0000-0000-0000-000000000001';
set role authenticated;
insert into public.personas (id, user_id, nombre, parentesco) values ('00000000-0000-0000-0000-0000000000a1', auth.uid(), 'Yo', 'yo');
insert into public.documentos (id, user_id, persona_id, tipo, numero, vence, datos, archivos) values
  ('00000000-0000-0000-0000-0000000000d1', auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'pasaporte', 'X1', '2030-01-01',
   '[{"etiqueta":"Libro","valor":"1"}]', array['00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-0000000000d1/a.jpg']);
insert into storage.objects (bucket_id, name) values ('documentos', '00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-0000000000d1/a.jpg');
select public.espera_error($q$ insert into public.documentos (user_id, persona_id, tipo) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'cartera') $q$, 'tipo desconocido');
select public.espera_error($q$ insert into public.documentos (user_id, persona_id, tipo, emitido, vence) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'ine', '2030-01-01', '2020-01-01') $q$, 'expedición tras vencimiento');
select public.espera_error($q$ insert into public.documentos (user_id, persona_id, tipo, datos) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'ine', '{"a":1}') $q$, 'datos no es lista');
select public.espera_error($q$ insert into public.personas (user_id, nombre, parentesco) values (auth.uid(), '  ', 'yo') $q$, 'nombre vacío');
select public.espera_error($q$ insert into storage.objects (bucket_id, name) values ('documentos', '00000000-0000-0000-0000-000000000002/x/a.jpg') $q$, 'subir a carpeta ajena');
update public.documentos set fijado = true;
select public.espera((select fijado from public.documentos), 'fija');

-- Amigo: no ve ni toca nada del dueño, ni sus archivos.
set prueba.uid = '00000000-0000-0000-0000-000000000002';
select public.espera((select count(*) from public.personas) = 0 and (select count(*) from public.documentos) = 0
  and (select count(*) from storage.objects) = 0, 'el amigo no ve nada');
select public.espera_error($q$ insert into public.documentos (user_id, persona_id, tipo) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'ine') $q$, 'documento en persona ajena');
select public.espera_error($q$ insert into public.personas (user_id, nombre) values ('00000000-0000-0000-0000-000000000001', 'x') $q$, 'fila a nombre de otro');
with c as (delete from storage.objects returning 1) select public.espera((select count(*) from c) = 0, 'el amigo no borra archivos ajenos');
insert into public.personas (user_id, nombre) values (auth.uid(), 'Suyo');
insert into storage.objects (bucket_id, name) values ('documentos', '00000000-0000-0000-0000-000000000002/x/a.jpg');

-- Lectora: a diferencia de vencimientos, no lee nada (pasaportes y números son solo del titular) ni escribe.
set prueba.uid = '00000000-0000-0000-0000-000000000003';
select public.espera((select count(*) from public.personas) = 0 and (select count(*) from public.documentos) = 0
  and (select count(*) from storage.objects) = 0, 'la lectora no ve nada');
select public.espera_error($q$ insert into public.personas (user_id, nombre) values (auth.uid(), 'x') $q$, 'alta de la lectora');
select public.espera_error($q$ insert into storage.objects (bucket_id, name) values ('documentos', '00000000-0000-0000-0000-000000000003/x/a.jpg') $q$, 'subida de la lectora');

-- Anónimo: sin permiso.
set role anon;
select public.espera_error('select * from public.' || t, 'anon en ' || t) from unnest(array['personas', 'documentos']) t;

-- Borrar la persona borra sus documentos.
reset role;
delete from public.personas where id = '00000000-0000-0000-0000-0000000000a1';
select public.espera((select count(*) from public.documentos) = 0, 'cascada de la persona');
select 'PERMISOS OK' as resultado;
