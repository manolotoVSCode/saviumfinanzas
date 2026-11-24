-- Permisos de 20261124110000_vencimientos.sql. SOLO en un Postgres local y vacío:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/vencimientos_rls.sql
-- Monta un esquema mínimo, aplica la migración real y comprueba cada caso. Nunca contra Supabase.
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create table public.cuentas (id uuid primary key);
create table public.categorias (id uuid primary key);
create table public.transacciones (id uuid primary key, user_id uuid);
create table public.lectores (propietario_id uuid, lector_id uuid);
grant select on public.lectores to authenticated;
create function public.update_updated_at_column() returns trigger language plpgsql as
  $$ begin new.updated_at = now(); return new; end $$;
create function public.es_lector() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.lectores where lector_id = (select auth.uid())) $$;

\ir ../migrations/20261124110000_vencimientos.sql

\set dueno  '00000000-0000-0000-0000-000000000001'
\set amigo  '00000000-0000-0000-0000-000000000002'
\set lectora '00000000-0000-0000-0000-000000000003'
insert into auth.users values (:'dueno'), (:'amigo'), (:'lectora');
insert into public.lectores values (:'dueno', :'lectora');
insert into public.transacciones values ('00000000-0000-0000-0000-0000000000f1', :'dueno');

create function public.espera_error(consulta text, caso text) returns void language plpgsql as $$
begin
  begin execute consulta; exception when others then return; end;
  raise exception 'Debía fallar: %', caso;
end $$;
create function public.espera(valor boolean, caso text) returns void language plpgsql as $$
begin if valor is not true then raise exception 'Falla: %', caso; end if; end $$;
grant execute on function public.espera_error(text, text), public.espera(boolean, text) to anon, authenticated;

-- Dueño: crea todo.
set prueba.uid = '00000000-0000-0000-0000-000000000001';
set role authenticated;
insert into public.activos (id, user_id, tipo, nombre) values ('00000000-0000-0000-0000-0000000000a1', auth.uid(), 'coche', 'Coche');
insert into public.activo_kilometrajes (user_id, activo_id, fecha, km, km_anual) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', '2027-01-01', 10000, 12000);
insert into public.vencimientos (id, user_id, activo_id, clase, tipo, concepto, fecha) values
  ('00000000-0000-0000-0000-0000000000b1', auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'pago', 'seguro', 'Seguro', '2027-03-01');
insert into public.vencimiento_decisiones (user_id, vencimiento_id, ocurrencia, tipo, transaccion_id) values
  (auth.uid(), '00000000-0000-0000-0000-0000000000b1', '2027-03-01', 'vinculado', '00000000-0000-0000-0000-0000000000f1');
insert into public.anuales_inactivos (user_id, grupo_id) values (auth.uid(), 'g');
select public.espera_error($q$ insert into public.vencimiento_decisiones (user_id, vencimiento_id, ocurrencia, tipo) values (auth.uid(), '00000000-0000-0000-0000-0000000000b1', '2027-03-01', 'hecho') $q$, 'dos cierres de la misma ocurrencia');
select public.espera_error($q$ insert into public.vencimiento_decisiones (user_id, vencimiento_id, ocurrencia, tipo) values (auth.uid(), '00000000-0000-0000-0000-0000000000b1', '2028-03-01', 'vinculado') $q$, 'vinculado sin movimiento');
select public.espera_error($q$ insert into public.vencimientos (user_id, clase, tipo, concepto, fecha, avisos) values (auth.uid(), 'pago', 'otro', 'x', '2027-01-01', '{0}') $q$, 'aviso 0');
select public.espera_error($q$ insert into public.vencimientos (user_id, clase, tipo, concepto, fecha, enlace) values (auth.uid(), 'pago', 'otro', 'x', '2027-01-01', 'http://x') $q$, 'enlace sin https');
select public.espera_error($q$ insert into public.vencimientos (user_id, clase, tipo, concepto, fecha, cada_km) values (auth.uid(), 'mantenimiento', 'mantenimiento', 'x', '2027-01-01', 5000) $q$, 'km sin activo');
update public.activos set archivado = true;
select public.espera((select archivado from public.vencimientos where id = '00000000-0000-0000-0000-0000000000b1'), 'archivar se propaga');
update public.vencimientos set archivado = false;
select public.espera((select archivado from public.vencimientos where id = '00000000-0000-0000-0000-0000000000b1'), 'el activo manda sobre archivado');
update public.activos set archivado = false;
select public.espera((select not archivado from public.vencimientos where id = '00000000-0000-0000-0000-0000000000b1'), 'desarchivar se propaga');

-- Amigo: ni ve ni cuelga nada del dueño.
set prueba.uid = '00000000-0000-0000-0000-000000000002';
select public.espera((select count(*) from public.vencimientos) = 0 and (select count(*) from public.activos) = 0
  and (select count(*) from public.vencimiento_decisiones) = 0 and (select count(*) from public.activo_kilometrajes) = 0
  and (select count(*) from public.anuales_inactivos) = 0, 'el amigo no ve nada');
select public.espera_error($q$ insert into public.vencimientos (user_id, activo_id, clase, tipo, concepto, fecha) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'pago', 'otro', 'x', '2027-01-01') $q$, 'vencimiento en activo ajeno');
select public.espera_error($q$ insert into public.vencimiento_decisiones (user_id, vencimiento_id, ocurrencia, tipo) values (auth.uid(), '00000000-0000-0000-0000-0000000000b1', '2029-01-01', 'hecho') $q$, 'decisión en vencimiento ajeno');
select public.espera_error($q$ insert into public.activos (user_id, tipo, nombre) values ('00000000-0000-0000-0000-000000000001', 'moto', 'x') $q$, 'fila a nombre de otro');
insert into public.anuales_inactivos (user_id, grupo_id) values (auth.uid(), 'suyo');

-- Lectora: lee cuatro tablas, ninguna ficha, y no escribe ni a su nombre.
set prueba.uid = '00000000-0000-0000-0000-000000000003';
select public.espera((select count(*) from public.vencimientos) = 1 and (select count(*) from public.vencimiento_decisiones) = 1
  and (select count(*) from public.activo_kilometrajes) = 1 and (select count(*) from public.anuales_inactivos) = 1, 'la lectora lee');
select public.espera((select count(*) from public.activos) = 0 and (select count(*) from public.activo_reglas) = 0, 'la lectora no ve fichas');
select public.espera_error($q$ insert into public.vencimientos (user_id, clase, tipo, concepto, fecha) values (auth.uid(), 'pago', 'otro', 'x', '2027-01-01') $q$, 'alta de la lectora');
select public.espera_error($q$ insert into public.anuales_inactivos (user_id, grupo_id) values (auth.uid(), 'x') $q$, 'inactivo de la lectora');
select public.espera_error($q$ insert into public.activos (user_id, tipo, nombre) values (auth.uid(), 'moto', 'x') $q$, 'activo de la lectora');
with c as (update public.vencimientos set concepto = 'x' returning 1) select public.espera((select count(*) from c) = 0, 'cambio de la lectora');
with c as (delete from public.vencimientos returning 1) select public.espera((select count(*) from c) = 0, 'baja de la lectora');

-- Anónimo: sin permiso.
set role anon;
select public.espera_error('select * from public.' || t, 'anon en ' || t)
from unnest(array['activos', 'activo_kilometrajes', 'activo_reglas', 'vencimientos', 'vencimiento_decisiones', 'anuales_inactivos']) t;

-- Borrar el movimiento borra la decisión; borrar el activo, lo suyo.
reset role;
delete from public.transacciones;
select public.espera((select count(*) from public.vencimiento_decisiones) = 0, 'cascada del movimiento');
delete from public.activos;
select public.espera((select count(*) from public.vencimientos) = 0 and (select count(*) from public.activo_kilometrajes) = 0, 'cascada del activo');
select 'PERMISOS OK' as resultado;
