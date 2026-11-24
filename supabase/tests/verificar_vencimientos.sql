-- Solo lectura. Tras aplicar las migraciones: 7 filas, todas con rls = true y políticas = esperadas.
select c.relname as tabla, c.relrowsecurity as rls, count(p.policyname) as politicas,
       case when c.relname in ('vencimientos', 'vencimiento_decisiones', 'activo_kilometrajes', 'anuales_inactivos') then 5 else 4 end as esperadas
from pg_class c
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
where c.relname in ('activos', 'activo_kilometrajes', 'activo_reglas', 'vencimientos', 'vencimiento_decisiones', 'anuales_inactivos', 'checklist_items')
group by 1, 2 order by 1;
