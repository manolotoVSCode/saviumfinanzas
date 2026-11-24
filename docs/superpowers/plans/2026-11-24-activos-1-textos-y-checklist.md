# Activos · Entrega 1: textos y Checklist — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saber si los movimientos del usuario permiten reconocer cada pago y cerrar la escritura de la lectora en el Checklist.

**Architecture:** Una migración añade las tres políticas restrictivas que faltan. La comprobación de textos es una consulta de solo lectura que corre el usuario, o el asistente con su permiso expreso; su resultado no entra al repositorio.

**Tech Stack:** PostgreSQL (Supabase).

**Spec:** `docs/superpowers/specs/2026-11-24-activos-design.md`, entrega 1.

## Global Constraints

- Repositorio público: ningún texto, importe ni dato real del usuario en código, pruebas, documentos o commits.
- La migración se escribe en `supabase/migrations/` y la ejecuta el usuario en el SQL Editor de SAVIUM APP. Nunca se aplica por él.
- Toda consulta de datos lleva `user_id = '01ad1bcc-00e7-47a7-88b6-8b2fc8afa52e'`: el SQL Editor ignora RLS y hay otras cuentas. Solo muestra la última sentencia: una consulta por vez.
- Commits en español, por tema, con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca `git push`.
- Un Postgres local exige permiso del usuario: se rechazó el 2026-11-24. Si no lo da, la comprobación es la del paso 3 y se dice así.

## Review Focus

1. **Aplicar la migración dos veces** no debe fallar: cada política va precedida de `drop policy if exists` (tarea 1).
2. **El titular debe seguir pudiendo** crear, marcar y borrar tareas (tarea 1, paso 4).
3. **Un texto con `%`, comillas o saltos de línea** no debe romper la consulta de textos (tarea 2: solo agrupa, no concatena).
4. **Un concepto pagado en otra divisa** debe verse separado (tarea 2 agrupa por divisa).
5. **Un pago sin la subcategoría esperada** debe aparecer: la consulta busca también por el comentario (tarea 2).

---

### Task 1: políticas restrictivas del Checklist

**Files:**
- Create: `supabase/migrations/20261124100000_checklist_lectores.sql`

**Interfaces:**
- Consumes: `public.es_lector()` (`20261014120000_lectores_sin_escritura.sql`).
- Produces: en `checklist_items`, las políticas «Lectores: sin altas», «Lectores: sin cambios» y «Lectores: sin bajas».

- [ ] **Step 1: escribir la migración**

```sql
-- checklist_items nació después de 20261014120000, que pide estas políticas a toda tabla nueva con user_id.
drop policy if exists "Lectores: sin altas" on public.checklist_items;
drop policy if exists "Lectores: sin cambios" on public.checklist_items;
drop policy if exists "Lectores: sin bajas" on public.checklist_items;
create policy "Lectores: sin altas" on public.checklist_items as restrictive for insert to authenticated with check (not public.es_lector());
create policy "Lectores: sin cambios" on public.checklist_items as restrictive for update to authenticated using (not public.es_lector()) with check (not public.es_lector());
create policy "Lectores: sin bajas" on public.checklist_items as restrictive for delete to authenticated using (not public.es_lector());
```

- [ ] **Step 2: buscar otras tablas posteriores sin estas políticas**

Run: `for f in supabase/migrations/2026101[4-9]* supabase/migrations/202610[2-3]* supabase/migrations/202611*; do grep -il "create table" "$f"; done`
Expected: revisar cada tabla con `user_id` de la lista; solo `checklist_items` carece de las políticas. Si aparece otra, añadirla a esta migración y decirlo.

- [ ] **Step 3: dar al usuario la migración y, aparte, esta verificación**

```sql
select policyname, permissive, cmd from pg_policies
where schemaname = 'public' and tablename = 'checklist_items' order by cmd, policyname;
```

Expected: cuatro filas; tres `RESTRICTIVE` (`INSERT`, `UPDATE`, `DELETE`) y una `PERMISSIVE` (`ALL`).

- [ ] **Step 4: comprobar con el titular en la web** que crear, marcar y borrar una tarea funciona. Con la lectora, solo si el usuario lo hace en su sesión; si no, anotar «no comprobado».

- [ ] **Step 5: commit**

```bash
git add supabase/migrations/20261124100000_checklist_lectores.sql
git commit -m "Checklist: la lectora no puede escribir ni a su nombre"
```

### Task 2: comprobar los textos

**Files:** ninguno en el repositorio. El resultado se entrega en el chat.

**Interfaces:**
- Produces: por cada obligación, una etiqueta `reconocible` | `por confirmar` | `sin movimiento`, con subcategoría y texto propuestos. La carga de las entregas 3 y 4 la usa.

- [ ] **Step 1: obtener el sí expreso del usuario para esta lectura** y acordar si la corre él o el asistente.

- [ ] **Step 2: correr la consulta**

```sql
-- Solo lectura. Filtra por el titular: el editor ignora RLS.
select c.categoria, c.subcategoria, c.frecuencia_seguimiento, t.divisa, t.comentario,
       count(*) as veces, min(t.fecha) as primera, max(t.fecha) as ultima,
       min(t.gasto) as gasto_min, max(t.gasto) as gasto_max, max(t.ingreso) as ingreso_max
from public.transacciones t
join public.categorias c on c.id = t.subcategoria_id
where t.user_id = '01ad1bcc-00e7-47a7-88b6-8b2fc8afa52e'
  and c.user_id = t.user_id
  and t.fecha >= current_date - interval '36 months'
  and (c.categoria || ' ' || c.subcategoria || ' ' || t.comentario) ~*
      '(segur|tenencia|refrendo|revalidaci|predial|verificaci|taller|servicio|llanta|mantenimiento|impermeab|fumiga|renta|alquiler|arrenda)'
group by 1, 2, 3, 4, 5
order by 1, 2, ultima desc;
```

Columnas comprobadas en `src/integrations/supabase/types.ts` el 2026-11-24.

- [ ] **Step 3: clasificar.** `reconocible`: una subcategoría y al menos una palabra presentes en todos los pagos de la serie y en ningún otro concepto de esa subcategoría y divisa. `por confirmar`: se distingue, pero no siempre. `sin movimiento`: no aparece.

- [ ] **Step 4: entregar la tabla al usuario** y parar. Si seguro, tenencia y predial no son `reconocible`, la entrega 2 no empieza sin que él decida.
