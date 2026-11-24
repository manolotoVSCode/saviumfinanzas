-- Activos y vencimientos (docs/superpowers/specs/2026-11-24-activos-design.md).
-- El estado de cada vencimiento se calcula con los movimientos (src/lib/finance/vencimientos);
-- aquí solo se guardan las fichas, los vencimientos y lo que decide el usuario.

create table public.activos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  tipo             text not null check (tipo in ('coche', 'moto', 'casa')),
  nombre           text not null check (length(btrim(nombre)) > 0),
  entidad          text,
  descripcion      text,
  placa            text,
  numero_serie     text,
  cuenta_predial   text,
  cuenta_id        uuid references public.cuentas (id) on delete set null,
  aseguradora      text,
  poliza           text,
  poliza_hasta     date,
  suma_asegurada   numeric check (suma_asegurada >= 0),
  suma_divisa      text not null default 'MXN',
  beneficiarios    text,
  como_reclamar    text,
  donde_documentos text,
  notas            text,
  archivado        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id)
);

create table public.activo_kilometrajes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  activo_id  uuid not null,
  fecha      date not null,
  km         integer not null check (km >= 0),
  km_anual   integer check (km_anual > 0),
  created_at timestamptz not null default now(),
  unique (activo_id, fecha),
  foreign key (activo_id, user_id) references public.activos (id, user_id) on delete cascade
);

create table public.activo_reglas (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  activo_id    uuid not null,
  categoria_id uuid not null references public.categorias (id) on delete cascade,
  texto        text,
  sentido      text not null check (sentido in ('gasto', 'renta')),
  created_at   timestamptz not null default now(),
  foreign key (activo_id, user_id) references public.activos (id, user_id) on delete cascade
);

-- `fecha`: primer vencimiento, o última vez que se hizo si el ancla es 'ultima_vez'.
-- `categoria_ids`: sin clave ajena a propósito; una subcategoría borrada deja de coincidir.
-- `archivado`: copia de activos.archivado, para que la lectora no necesite leer `activos`.
create table public.vencimientos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  activo_id      uuid,
  clase          text not null check (clase in ('pago', 'documento', 'mantenimiento', 'cobro')),
  tipo           text not null check (tipo in ('seguro', 'tenencia', 'verificacion', 'predial', 'contrato', 'licencia',
                   'circulacion', 'pasaporte', 'visa', 'garantia', 'mantenimiento', 'renta', 'otro')),
  concepto       text not null check (length(btrim(concepto)) > 0),
  ancla          text not null default 'fija' check (ancla in ('fija', 'ultima_vez')),
  fecha          date not null,
  cada_meses     integer check (cada_meses > 0),
  cada_km        integer check (cada_km > 0),
  ultimo_km      integer check (ultimo_km >= 0),
  cita           date,
  importe        numeric check (importe >= 0),
  importe_de     date,
  divisa         text not null default 'MXN',
  categoria_ids  uuid[] not null default '{}',
  texto          text,
  proveedor      text,
  pronto_pago    date,
  pronto_pago_de date,
  avisos         integer[] not null default '{60,30,15,3}'
                   check (array_position(avisos, null) is null and 0 < all (avisos)),
  enlace         text check (enlace ~ '^https://'),
  activa         boolean not null default true,
  archivado      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id),
  foreign key (activo_id, user_id) references public.activos (id, user_id) on delete cascade,
  constraint vencimientos_km check (cada_km is null or (activo_id is not null and ancla = 'ultima_vez')),
  constraint vencimientos_pronto_pago check ((pronto_pago is null) = (pronto_pago_de is null))
);

create table public.vencimiento_decisiones (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  vencimiento_id uuid not null,
  ocurrencia     date not null,
  tipo           text not null check (tipo in ('vinculado', 'rechazado', 'hecho')),
  fecha_real     date,
  transaccion_id uuid references public.transacciones (id) on delete cascade,
  created_at     timestamptz not null default now(),
  foreign key (vencimiento_id, user_id) references public.vencimientos (id, user_id) on delete cascade,
  constraint decisiones_movimiento check ((tipo = 'hecho') = (transaccion_id is null))
);
create unique index vencimiento_decisiones_cierre on public.vencimiento_decisiones (vencimiento_id, ocurrencia)
  where tipo in ('vinculado', 'hecho');
create unique index vencimiento_decisiones_rechazo on public.vencimiento_decisiones (vencimiento_id, ocurrencia, transaccion_id)
  where tipo = 'rechazado';
create index idx_vencimiento_decisiones_transaccion on public.vencimiento_decisiones (transaccion_id);

-- Antes vivía en localStorage ('inactive_annual_payments'), distinto en cada navegador.
create table public.anuales_inactivos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  grupo_id   text not null,
  created_at timestamptz not null default now(),
  unique (user_id, grupo_id)
);

-- El activo manda sobre el `archivado` de sus vencimientos.
create function public.vencimiento_copia_archivado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.archivado := coalesce((select a.archivado from public.activos a where a.id = new.activo_id and a.user_id = new.user_id), false);
  return new;
end $$;
create trigger vencimientos_archivado before insert or update on public.vencimientos
  for each row execute function public.vencimiento_copia_archivado();

create function public.activo_propaga_archivado() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.vencimientos set archivado = new.archivado where activo_id = new.id;
  return new;
end $$;
create trigger activos_archivado after update of archivado on public.activos
  for each row when (old.archivado is distinct from new.archivado) execute function public.activo_propaga_archivado();

create trigger update_activos_updated_at before update on public.activos
  for each row execute function public.update_updated_at_column();
create trigger update_vencimientos_updated_at before update on public.vencimientos
  for each row execute function public.update_updated_at_column();

-- activos
create index idx_activos_user on public.activos (user_id);
revoke all on public.activos from anon;
grant select, insert, update, delete on public.activos to authenticated;
grant all on public.activos to service_role;
alter table public.activos enable row level security;
create policy "Dueño" on public.activos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.activos as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.activos as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.activos as restrictive for delete to authenticated using (not public.es_lector());

-- activo_kilometrajes
create index idx_activo_kilometrajes_user on public.activo_kilometrajes (user_id);
revoke all on public.activo_kilometrajes from anon;
grant select, insert, update, delete on public.activo_kilometrajes to authenticated;
grant all on public.activo_kilometrajes to service_role;
alter table public.activo_kilometrajes enable row level security;
create policy "Dueño" on public.activo_kilometrajes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.activo_kilometrajes as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.activo_kilometrajes as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.activo_kilometrajes as restrictive for delete to authenticated using (not public.es_lector());
create policy "Lectores: solo lectura" on public.activo_kilometrajes for select to authenticated
  using (exists (select 1 from public.lectores l where l.propietario_id = activo_kilometrajes.user_id and l.lector_id = (select auth.uid())));

-- activo_reglas
create index idx_activo_reglas_user on public.activo_reglas (user_id);
revoke all on public.activo_reglas from anon;
grant select, insert, update, delete on public.activo_reglas to authenticated;
grant all on public.activo_reglas to service_role;
alter table public.activo_reglas enable row level security;
create policy "Dueño" on public.activo_reglas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.activo_reglas as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.activo_reglas as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.activo_reglas as restrictive for delete to authenticated using (not public.es_lector());

-- vencimientos
create index idx_vencimientos_user on public.vencimientos (user_id);
revoke all on public.vencimientos from anon;
grant select, insert, update, delete on public.vencimientos to authenticated;
grant all on public.vencimientos to service_role;
alter table public.vencimientos enable row level security;
create policy "Dueño" on public.vencimientos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.vencimientos as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.vencimientos as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.vencimientos as restrictive for delete to authenticated using (not public.es_lector());
create policy "Lectores: solo lectura" on public.vencimientos for select to authenticated
  using (exists (select 1 from public.lectores l where l.propietario_id = vencimientos.user_id and l.lector_id = (select auth.uid())));

-- vencimiento_decisiones
create index idx_vencimiento_decisiones_user on public.vencimiento_decisiones (user_id);
revoke all on public.vencimiento_decisiones from anon;
grant select, insert, update, delete on public.vencimiento_decisiones to authenticated;
grant all on public.vencimiento_decisiones to service_role;
alter table public.vencimiento_decisiones enable row level security;
create policy "Dueño" on public.vencimiento_decisiones for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.vencimiento_decisiones as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.vencimiento_decisiones as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.vencimiento_decisiones as restrictive for delete to authenticated using (not public.es_lector());
create policy "Lectores: solo lectura" on public.vencimiento_decisiones for select to authenticated
  using (exists (select 1 from public.lectores l where l.propietario_id = vencimiento_decisiones.user_id and l.lector_id = (select auth.uid())));

-- anuales_inactivos
create index idx_anuales_inactivos_user on public.anuales_inactivos (user_id);
revoke all on public.anuales_inactivos from anon;
grant select, insert, update, delete on public.anuales_inactivos to authenticated;
grant all on public.anuales_inactivos to service_role;
alter table public.anuales_inactivos enable row level security;
create policy "Dueño" on public.anuales_inactivos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Lectores: sin altas" on public.anuales_inactivos as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.anuales_inactivos as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.anuales_inactivos as restrictive for delete to authenticated using (not public.es_lector());
create policy "Lectores: solo lectura" on public.anuales_inactivos for select to authenticated
  using (exists (select 1 from public.lectores l where l.propietario_id = anuales_inactivos.user_id and l.lector_id = (select auth.uid())));
