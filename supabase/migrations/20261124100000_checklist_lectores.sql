-- checklist_items nació después de 20261014120000, que pide estas políticas a toda tabla nueva con user_id.
drop policy if exists "Lectores: sin altas" on public.checklist_items;
drop policy if exists "Lectores: sin cambios" on public.checklist_items;
drop policy if exists "Lectores: sin bajas" on public.checklist_items;
create policy "Lectores: sin altas" on public.checklist_items as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.checklist_items as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.checklist_items as restrictive for delete to authenticated using (not public.es_lector());
