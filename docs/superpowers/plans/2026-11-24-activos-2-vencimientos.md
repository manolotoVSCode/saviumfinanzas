# Activos · Entrega 2: Vencimientos — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir Pagos Anuales por «Vencimientos»: un motor que calcula qué está por vencer y qué ya cubrieron los movimientos, en una pantalla, en alertas y en cuentas por pagar (CxP), sin duplicados.

**Architecture:** El estado se calcula; solo se guardan vencimientos, decisiones, lecturas de kilometraje e inactivos. El motor es puro en TypeScript y se porta a Swift con fixtures compartidos. CxP, alertas, la pantalla y «Para mi familia» consumen el mismo resultado.

**Tech Stack:** React 18, TypeScript, TanStack Query, Supabase, vitest, Swift (SaviumCore, Swift Testing).

**Spec:** `docs/superpowers/specs/2026-11-24-activos-design.md`. Este plan cubre la entrega 2. La entrega 1 se cerró el 2026-11-24 con tres ajustes a la spec: texto opcional, gemelos y varias subcategorías.

## Global Constraints

- Repositorio público: datos siempre ficticios; ni placas, series, pólizas, domicilios ni textos reales.
- Textos de UI, nombres y commits en español; commits con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca `git push`.
- La migración la ejecuta el usuario en SAVIUM APP. El código tolera que falte (`42P01`, `PGRST205`): sin vencimientos, todo lo demás igual que hoy.
- Lógica pura: `now` por parámetro, `parseFechaLocal` y `toFechaISO`; nunca `new Date('YYYY-MM-DD')` ni `toISOString()` para días.
- Avisos por defecto 60, 30, 15 y 3 días; mantenimiento, 30 y 7. Margen ±35 % en pagos y cobros; 50 % a 200 % en mantenimiento. Subida: más de 1 %. *Vencido* hasta 90 días antes del corte; anual detectado, 30.
- Kilometraje: ritmo entre las dos últimas lecturas si distan 90 días o más; si no, `km_anual / 365`.
- Cada tarea termina con `npm test` y `npx tsc --noEmit -p tsconfig.app.json` en verde (base 2026-11-24: 318 pruebas). La última, además, `npm run lint` y `npm run build`.
- Las pruebas de Swift y el Postgres local necesitan permiso del usuario (rechazados el 2026-11-24 dentro del sandbox). Sin él, se entregan como «no comprobado», nunca como hechos.

## Review Focus

1. **Movimiento con el mismo texto, importe parecido y fecha en la ventana de otro vencimiento:** no se cierra; queda por confirmar en los dos (tarea 3).
2. **Cambio de año en el texto del banco** («SEGURO 2025» → «SEGURO 2026»): el grupo no se parte; con texto distinto, el grupo viejo no deja una fila fantasma (tarea 5).
3. **Vencimiento el 31 y mes corto:** 31 ene → 28 feb → 31 mar, nunca 3 mar (tarea 2).
4. **Fallo o ausencia de las tablas nuevas:** Alertas, CxP y la pantalla siguen con los anuales detectados (tarea 7).
5. **`localStorage` corrupto o que no se puede escribir al migrar inactivos:** no se pierde nada ni falla la página (tarea 7).

## Estructura de archivos

- `src/lib/finance/vencimientos/tipos.ts`: tipos y constantes.
- `src/lib/finance/vencimientos/{ocurrencias,kilometraje,cierre}.ts`: fechas, km y evaluación.
- `src/lib/finance/vencimientos/{presentacion,alertas}.ts`: lista por fecha, total anual y alertas.
- `src/lib/finance/annualPayments.ts`, `cxp.ts`, `alerts.ts`, `familiaResumen.ts`: se adaptan.
- `src/hooks/{useVencimientos,useAnualesInactivos}.ts`.
- `src/pages/Vencimientos.tsx` y `src/components/vencimientos/*`. Se borran `PagosAnuales.tsx` y `AnnualPaymentsTracker.tsx`.
- `ios/SaviumCore/Sources/SaviumCore/{Vencimientos,AnualesDetectados}.swift`.
- `shared/fixtures/{vencimientos,anuales}.json`.

---

### Task 1: migración y tipos de base

**Files:**
- Create: `supabase/migrations/20261124110000_vencimientos.sql`, `supabase/tests/vencimientos_rls.sql`
- Modify: `src/integrations/supabase/types.ts`, `src/lib/backup/respaldo.ts`, `src/lib/backup/respaldo.test.ts`

**Interfaces:**
- Produces: tablas `activos`, `activo_kilometrajes`, `activo_reglas`, `vencimientos`, `vencimiento_decisiones`, `anuales_inactivos`, con las columnas de la spec.

- [ ] **Step 1: ampliar la prueba de cobertura.** En «los padres van antes que las hijas»: `pos('activos') < pos('activo_kilometrajes')`, `pos('activos') < pos('vencimientos')`, `pos('vencimientos') < pos('vencimiento_decisiones')`, `pos('transacciones') < pos('vencimiento_decisiones')`, `pos('anuales_inactivos') >= 0`, todos con `clave: 'id'`.
- [ ] **Step 2:** `npx vitest run src/lib/backup`. Expected: FAIL.
- [ ] **Step 3: escribir la migración.** Todas con `id uuid` por defecto, `user_id uuid not null references auth.users on delete cascade`, índice por `user_id`, RLS, política de dueño `(select auth.uid()) = user_id` en `USING` y `WITH CHECK`, las tres restrictivas, `revoke all ... from anon`, grants y, donde hay `updated_at`, el trigger `update_updated_at_column()`. Comprobaciones:
  - `activos`: `unique (id, user_id)`; `tipo in ('coche','moto','casa')`; nombre no vacío.
  - hijas de `activos`: `foreign key (activo_id, user_id) references activos (id, user_id) on delete cascade`.
  - `activo_kilometrajes`: `km >= 0`, `km_anual is null or km_anual > 0`, `unique (activo_id, fecha)`. Las reglas «primera lectura con `km_anual`» y «km no decreciente» las valida el cliente en la entrega 4.
  - `activo_reglas`: `sentido in ('gasto','renta')`.
  - `vencimientos.categoria_ids uuid[] not null default '{}'`.
  - `vencimientos`: listas de `clase`, `tipo` y `ancla` de la spec; `unique (id, user_id)`; `cada_meses > 0` y `cada_km > 0` si no son nulos; `cada_km` exige `activo_id` y `ancla = 'ultima_vez'`; `importe >= 0`; `enlace ~ '^https://'`; `avisos integer[] not null default '{60,30,15,3}'`, sin nulos y todos > 0.
  - Trigger: al insertar o cambiar `activo_id` copia `activos.archivado`; al cambiar `activos.archivado` lo propaga a sus vencimientos.
  - `vencimiento_decisiones`: clave compuesta a `vencimientos`; `(tipo = 'hecho') = (transaccion_id is null)`; índice único `(vencimiento_id, ocurrencia) where tipo in ('vinculado','hecho')`; único `(vencimiento_id, ocurrencia, transaccion_id) where tipo = 'rechazado'`; `transaccion_id references transacciones on delete cascade`.
  - `anuales_inactivos`: `unique (user_id, grupo_id)`.
  - «Lectores: solo lectura» (`SELECT`) en `vencimientos`, `vencimiento_decisiones`, `activo_kilometrajes` y `anuales_inactivos`, con el patrón de `20261014130000`. Ninguna en `activos` ni `activo_reglas`.
- [ ] **Step 4: prueba de permisos** en `supabase/tests/vencimientos_rls.sql`, para Postgres local con un esquema `auth` mínimo. Casos: el dueño lee y escribe todo; un amigo no ve filas ajenas ni cuelga un vencimiento de un activo ajeno; la lectora lee las cuatro tablas, no lee `activos` ni `activo_reglas` y no escribe en ninguna; `anon` no lee nada; archivar un activo marca sus vencimientos; borrar una transacción borra su decisión. Cada caso lanza `raise exception` si falla.
- [ ] **Step 5:** con permiso, correrla con `psql -v ON_ERROR_STOP=1`. Expected: termina sin error. Nunca contra producción.
- [ ] **Step 6:** escribir a mano los seis bloques en `types.ts`, en el estilo generado, y añadir las tablas a `TABLAS_RESPALDO` tras `transacciones`, en el orden de la spec.
- [ ] **Step 7:** `npx vitest run src/lib/backup`. Expected: PASS. Commit: «Vencimientos: tablas, permisos y copia de seguridad».

### Task 2: fechas y kilometraje

**Files:**
- Create: `src/lib/finance/vencimientos/{tipos,ocurrencias,kilometraje}.ts` y sus pruebas
- Modify: `src/lib/finance/cxp.ts` (exportar `sumarMeses`)

**Interfaces:**
- Produces:

```ts
export type ClaseVencimiento = 'pago' | 'documento' | 'mantenimiento' | 'cobro';
export interface Vencimiento {
  id: string; activo_id: string | null; clase: ClaseVencimiento; tipo: string; concepto: string;
  ancla: 'fija' | 'ultima_vez'; fecha: string; cada_meses: number | null; cada_km: number | null; ultimo_km: number | null;
  cita: string | null; importe: number | null; importe_de: string | null; divisa: string;
  categoria_ids: string[]; texto: string | null; proveedor: string | null;
  pronto_pago: string | null; pronto_pago_de: string | null; avisos: number[]; enlace: string | null;
  activa: boolean; archivado: boolean; created_at: string;
}
export interface Decision { id: string; vencimiento_id: string; ocurrencia: string; tipo: 'vinculado' | 'rechazado' | 'hecho'; fecha_real: string | null; transaccion_id: string | null }
export interface LecturaKm { activo_id: string; fecha: string; km: number; km_anual: number | null }
export const ocurrenciasFijas: (v: Vencimiento, hasta: Date) => string[];           // desde 24 meses antes de `fecha`
export const ventana: (v: Vencimiento, ocurrencia: string) => { desde: string; hasta: string | null };
export const proximaPorUltimaVez: (v: Vencimiento, ultima: { fecha: string; km: number | null }, lecturas: LecturaKm[]) => string | null;
export const kmEstimado: (lecturas: LecturaKm[], fecha: string) => number | null;
export const fechaParaKm: (lecturas: LecturaKm[], km: number) => string | null;
```

- [ ] **Step 1: pruebas que fallan.** Nombres y valores:
  - «31 de enero mensual»: `fecha` 2027-01-31, `cada_meses` 1, hasta 2027-04-30 → incluye `2027-02-28`, `2027-03-31`, `2027-04-30`.
  - «29 de febrero anual»: 2028-02-29 → `2029-02-28` … `2032-02-29`.
  - «única»: `cada_meses` nulo → una sola ocurrencia.
  - «ventana anual» de 2027-03-31: `desde` 2027-01-30, `hasta` 2027-07-29.
  - «ventana mensual, frontera a la anterior»: de 2027-04-15 a 2027-05-15 (30 días), la de abril termina el 2027-04-30 y la de mayo empieza el 2027-05-01.
  - «única»: 60 antes y 120 después. «Mantenimiento sin límite posterior»: `hasta` nulo y `desde` nunca antes de 30 días tras la última vez.
  - «ritmo con una lectura»: 10,000 km el 2027-01-01 y `km_anual` 18,250 → 10,500 el 2027-01-11.
  - «dos lecturas a 100 días»: 10,000 y 15,000 → ritmo 50/día; «a 30 días»: usa `km_anual`.
  - «km antes que meses»: última vez 2027-01-01 con 10,000 km, 12 meses o 5,000 km, 50 km/día → `2027-04-11`.
  - «sin lecturas»: `cada_km` no actúa y manda `cada_meses`; con ninguno, `null`.
- [ ] **Step 2:** `npx vitest run src/lib/finance/vencimientos`. Expected: FAIL.
- [ ] **Step 3: implementar.** Semiperiodo = días entre la ocurrencia y la siguiente, dividido entre 2 y redondeado hacia abajo. `desde` = ocurrencia − min(60, semiperiodo), y un día más si coincide con el fin de la anterior; `hasta` = ocurrencia + min(120, semiperiodo). En `ultima_vez`, antes = min(90, semiperiodo), 90 si solo hay km.
- [ ] **Step 4:** PASS. Commit: «Vencimientos: fechas y kilometraje estimado».

### Task 3: cierre y estados

**Files:**
- Create: `src/lib/finance/vencimientos/cierre.ts` y `cierre.test.ts`

**Interfaces:**
- Consumes: tarea 2.
- Produces:

```ts
export type EstadoOcurrencia = 'cubierto' | 'proximo' | 'pendiente_importar' | 'vencido' | 'sin_confirmar' | 'por_confirmar';
export interface OcurrenciaEvaluada {
  vencimientoId: string; ocurrencia: string; estado: EstadoOcurrencia;
  candidatos: string[]; cubiertoPor: string | null; hechoEl: string | null;
  importe: number | null; firme: boolean; importeCubierto: number | null;
}
export interface Evaluacion { ocurrencias: OcurrenciaEvaluada[]; reclamados: Set<string> }
export const normalizarTexto: (s: string) => string;   // minúsculas, sin acentos (ñ se conserva), signos a espacio
export const evaluarVencimientos: (e: {
  vencimientos: Vencimiento[]; decisiones: Decision[]; lecturas: LecturaKm[]; transacciones: Transaction[]; hasta: Date; now: Date;
}) => Evaluacion;
```

- [ ] **Step 1: pruebas que fallan**, con `now` 2027-04-20 salvo que se diga:
  - Cierre: un candidato a 10 % → `cubierto`; a 36 % → `por_confirmar`; a 35 % exacto → `cubierto`; sin referencia → `por_confirmar`; sin `texto` y subcategoría exclusiva → `cubierto`; sin `texto` y con otro vencimiento de otro grupo en ella → `por_confirmar`; pago en la segunda de dos subcategorías → `cubierto`; dos candidatos → `por_confirmar` con ambos.
  - Gemelos (mismo texto y subcategoría): un cargo para dos → los dos `por_confirmar`; dos cargos con referencias 454 y 472 e importes 460 y 480 → cubiertos, el menor con el menor; referencias e importes iguales y mismas fechas → `por_confirmar`; 3,587 y 5,329 cada uno con el suyo; tres cargos para dos → `por_confirmar`.
  - Compartido entre grupos distintos → los dos `por_confirmar`.
  - Texto: `texto` «seguro ñandú» coincide con «SEGURO ÑANDÚ 2027»; no con «seguro». Otra divisa u otra subcategoría no es candidato. Un ingreso no es candidato de `pago`; sí de `cobro`.
  - Decisiones: `hecho` y `vinculado` cubren; `rechazado` quita la pareja y reabre; un movimiento ausente en `transacciones` no cubre.
  - Mensualidad tardía: cargo en la ventana siguiente con la anterior sin cubrir → candidato solo de la siguiente; con `vinculado` a la anterior, la siguiente queda libre.
  - Referencia: firme de esa ocurrencia > última cubierta > `importe`.
  - Estados con `pago`: 2027-05-05 `proximo`; 2027-04-05 `pendiente_importar`; 2027-03-31 `vencido`; 2026-12-31 `vencido` (90 días antes del corte 2027-03-31); 2026-12-30 `sin_confirmar`. `documento` y mantenimiento sin subcategoría: `vencido` al día siguiente de su fecha. Mantenimiento vencido hace 200 días sigue `vencido`.
  - Mantenimiento: un cargo del 50 % y del 200 % cierran; 49 % y 201 % no. Dos tareas del mismo activo → `por_confirmar`; con dos `vinculado` al mismo movimiento, las dos cubiertas. Cargo anterior a `created_at` no cierra. Tras cubrir, la siguiente cuenta desde la fecha del movimiento.
  - `cita`: sustituye a la primera sin cubrir y deja de contar al cubrirse. En pausa o archivado: sin ocurrencias, pero sus movimientos siguen en `reclamados`.
  - `reclamados`: incluye cubiertos históricos, candidatos y coincidentes por subcategoría, divisa y texto; excluye rechazados.
- [ ] **Step 2:** FAIL. **Step 3: implementar**: decisiones; candidatos de todas las ocurrencias de la más antigua a la más nueva; los compartidos se resuelven sobre el conjunto completo, no según el orden de entrada. Añadir una prueba que baraje la entrada y exija el mismo resultado.
- [ ] **Step 4:** PASS. Commit: «Vencimientos: cierre con los movimientos».

### Task 4: anuales detectados

**Files:**
- Modify: `src/lib/finance/annualPayments.ts`; create `annualPayments.test.ts`, `shared/fixtures/anuales.json`

**Interfaces:**
- Produces: `AnnualPaymentGroup` gana `divisa: string` (del último movimiento) y `lastId: string`; `anualesVigentes(grupos: AnnualPaymentGroup[], o: { inactivos: Set<string>; reclamados: Set<string>; now: Date }): AnnualPaymentGroup[]`.

- [ ] **Step 1: fixture de normalización** (contrato con Swift): acentos, ñ, año de 4 cifras, fecha `12/03`, signos, espacios dobles, ü, emoji y más de 30 caracteres. El valor esperado se obtiene de la función actual, que no se cambia.
- [ ] **Step 2: pruebas.** `anualesVigentes` omite inactivos, los de último movimiento reclamado y los que vencieron más de 30 días antes del corte; conserva uno a 30 días exactos. El grupo con dos divisas toma la del último movimiento.
- [ ] **Step 3:** FAIL → implementar → PASS. Commit: «Anuales detectados: vigencia, divisa y contrato de agrupación».

### Task 5: cuentas por pagar

**Files:**
- Modify: `src/lib/finance/cxp.ts`, `cxp.test.ts`, `fixturesCompartidos.test.ts`, `shared/fixtures/cxp.json`

**Interfaces:**
- Consumes: `evaluarVencimientos`, `anualesVigentes`.
- Produces: `CxPTipo` gana `'Vencimiento'`; `CxPInput` gana `vencimientos?: { lista: Vencimiento[]; decisiones: Decision[]; lecturas: LecturaKm[] }` y `anualesInactivos?: Set<string>`. Ids de fila: `anual-${grupo.id}` y `venc-${vencimientoId}-${ocurrencia}`.

- [ ] **Step 1: casos de fixture.** Se añade `comentario` a los movimientos de `cxp.json` y `vencimientos`, `decisiones` y `anualesInactivos` opcionales por caso. Casos: dos seguros en una subcategoría suman los dos; grupo viejo con otro texto no aparece; inactivo no aparece; vencido a 30 días sale con su fecha original y a 31 no; un vencimiento reemplaza a su anual y a su recurrente; serie a medias no deja recurrente; varias ocurrencias mensuales en 90 días; mantenimiento con costo; sin importe, documento, cobro, por confirmar y archivado no salen; un préstamo anual no cambia. El caso actual pasa a esperar `anual-seg-` (comentario vacío).
- [ ] **Step 2:** FAIL. **Step 3: implementar**: `reclamados` sale de evaluar hasta `limite`; se retira solo de anuales y recurrentes. `detalle` del vencimiento: `Vence el pago · estimado` o `Vence el pago`; si está vencido o pendiente de importar, `Sin ver el pago en lo importado`.
- [ ] **Step 4:** PASS, incluidas las pruebas de provisiones sin cambios. Commit: «Cuentas por pagar: vencimientos y anuales por concepto».

### Task 6: motor en Swift

**Files:**
- Create: `ios/SaviumCore/Sources/SaviumCore/{Vencimientos,AnualesDetectados}.swift`, `Tests/SaviumCoreTests/{VencimientosTests,AnualesDetectadosTests}.swift`, `shared/fixtures/vencimientos.json`
- Modify: `PorPagar.swift`, `PorPagarTests.swift`, `fixturesCompartidos.test.ts`, `shared/fixtures/README.md`

**Interfaces:**
- Consumes: los fixtures y reglas de las tareas 2 a 5.
- Produces: `Vencimientos.evaluar(...)`, `AnualesDetectados.grupos(...)` y `.vigentes(...)`; `PorPagar.calcular` gana `vencimientos`, `decisiones`, `lecturas` y `anualesInactivos`, con valores vacíos por defecto; `subcategoriasRelevantes(_:vencimientos:)` añade sus `categoria_ids`.

- [ ] **Step 1:** pasar los casos de las tareas 2 y 3 a `vencimientos.json` y leerlos desde vitest. PASS en TypeScript.
- [ ] **Step 2:** pruebas Swift sobre `vencimientos.json`, `anuales.json` y `cxp.json`. Expected: FAIL.
- [ ] **Step 3: implementar.** La normalización replica el resultado de JavaScript: `\w` solo ASCII y corte a 30 unidades UTF-16. Los fixtures lo exigen.
- [ ] **Step 4:** con permiso, `swift test` en `ios/SaviumCore`. Expected: todo en verde y la App compila sin pasar parámetros nuevos. Commit: «SaviumCore: vencimientos y anuales por concepto».

### Task 7: datos en la web

**Files:**
- Create: `src/hooks/useVencimientos.ts`, `src/hooks/useAnualesInactivos.ts`, `src/lib/finance/vencimientos/migrarInactivos.ts` y su prueba
- Modify: `src/lib/finance/queryKeys.ts`

**Interfaces:**
- Produces: `useVencimientos(): { vencimientos, decisiones, lecturas, disponible: boolean, loading, crear, actualizar, borrar, decidir, deshacer }`; `useAnualesInactivos(): { inactivos: Set<string>, loading, alternar(id) }`; `migrarInactivos(leer, guardar, limpiar): Promise<void>`, pura respecto a `localStorage` y red.

- [ ] **Step 1: pruebas de `migrarInactivos`:** sube y limpia; si guardar falla no limpia; JSON corrupto no lanza ni limpia; `localStorage` inaccesible no lanza; dos veces no duplica; la lectora no migra.
- [ ] **Step 2:** FAIL → implementar → PASS. Lecturas por `datosId`; `42P01` y `PGRST205` → vacío y `disponible: false`. Con inactivos no disponibles, se sigue leyendo `localStorage`.
- [ ] **Step 3:** commit: «Vencimientos: acceso a datos».

### Task 8: alertas

**Files:**
- Create: `src/lib/finance/vencimientos/alertas.ts` y prueba
- Modify: `alerts.ts`, `alerts.test.ts`, `useAlerts.ts`, `Alertas.tsx`, `AlertasResumen.tsx`

**Interfaces:**
- Produces: `vencimientoAlerts(e: { vencimientos: Vencimiento[]; evaluacion: Evaluacion; now: Date }): Alert[]`; `AlertType` gana `'vencimiento'`; `AlertsInput` gana `vencimientos?` y `reclamados?: Set<string>`.

- [ ] **Step 1: pruebas.** A 45 días → una alerta, clave `venc:<id>:<ocurrencia>:60`; a 30 → `:30`; a 3 → alta; a 61 → ninguna. Vencido ayer sin importar → clave `:3`, media, texto «venció hace 1 día; sin ver el pago en lo importado». Vencido → `venc:<id>:<ocurrencia>:vencido`, alta. Por confirmar → `:confirmar`, media. Pronto pago a 15 días → `venc:<id>:<ocurrencia>:pronto:15`; trasladado un año incluye «fecha por revisar»; cubierto, ninguna. Subida de 1.01 → ninguna; mayor → `:subida`; mantenimiento, ninguna. `cobro` solo si vencido. Pago anual de grupo reclamado → ninguna. `href` siempre `/vencimientos`.
- [ ] **Step 2:** FAIL → implementar → PASS. En `useAlerts`, solo si `esAdmin(user.id)`; un fallo no bloquea. Ajustar el subtítulo de `Alertas.tsx`.
- [ ] **Step 3:** commit: «Alertas de vencimientos».

### Task 9: pantalla «Vencimientos»

**Files:**
- Create: `src/pages/Vencimientos.tsx`, `src/components/vencimientos/{ListaPorFecha,VencimientoDialog,PorConfirmar}.tsx`, `src/lib/finance/vencimientos/presentacion.ts` y prueba
- Modify: `App.tsx`, `Layout.tsx`, `SeguimientoGastos.tsx`, `CxP.tsx`, `PorPagarMovil.tsx`, `AnnualPaymentsTracker.tsx` y `PagosAnuales.tsx` (se borran), `Changelog.tsx`

**Interfaces:**
- Produces: `filasPorFecha(e): FilaVencimiento[]`; `totalAnual(filas, convertir, base): { pagos: number; mantenimiento: number }`; `insigniaVencimientos(evaluacion): number` (vencidos y por confirmar).

- [ ] **Step 1: pruebas:** orden por fecha; un detectado reclamado no sale; total con MXN y USD convertidos; mensual × 12; bimestral × 6; único no anualiza; mantenimiento aparte; inactivo fuera.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3: pantalla.** `PageHeader`, tarjeta «Por confirmar» arriba, lista, total e historial desplegable por fila. Para el administrador: alta y edición de `pago`, `documento` y `cobro`, «Convertir» en detectados (`cada_meses` 12, `fecha` la próxima, importe, subcategoría, divisa y `texto` con la normalización del concepto), «Ya lo pagué» o «Hecho» (en documentos pide la nueva fecha) y «Deshacer». Amigos: lista y desactivar. La pestaña «Por activo» y el mantenimiento llegan en las entregas 3 y 4: no se pinta una pestaña vacía.
- [ ] **Step 4: rutas y enlaces.** `/pagos-anuales` → `Navigate` a `/vencimientos`; menú «Vencimientos» con insignia; `CxP.tsx` y `PorPagarMovil.tsx` pasan vencimientos e inactivos, y esperan a que carguen antes de pintar totales. `PorPagarMovil` sigue sin provisiones.
- [ ] **Step 5: comprobar** con datos ficticios en `savium-dev`, claro y oscuro, 1280 y 375 de ancho: redirección, alta, convertir, confirmar, deshacer y tablas ausentes. Captura de cada una.
- [ ] **Step 6:** Changelog con la siguiente versión libre. Commit: «Vencimientos sustituye a Pagos Anuales».

### Task 10: «Para mi familia»

**Files:**
- Modify: `familiaResumen.ts`, `familiaResumen.test.ts`, `Familia.tsx`, `PagosFamilia.tsx`

**Interfaces:**
- Produces: `pagosRecurrentesFamilia` gana `vencimientos: { id: string; concepto: string; importe: number | null; divisa: string; cadaMeses: number | null; grupoHeredado: string | null }[]` y `reclamados`; `IdsExistentes` gana `vencimientos: string[]`, prefijo `venc`.

- [ ] **Step 1: pruebas:** un pago periódico sale una vez; su anual reclamado no; sin decisión propia hereda la de `anual:<grupo>`; con decisión propia, manda esta; `venc:` inexistente es huérfana y `anual:` heredado no; único, documento, cobro y mantenimiento no salen.
- [ ] **Step 2:** FAIL → implementar → PASS. `grupoHeredado`: grupo cuyo último movimiento reclama ese vencimiento.
- [ ] **Step 3:** commit: «Para mi familia lee los vencimientos».

### Task 11: cierre de la entrega

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint`, `npm run build`. Expected: todo en verde, sin avisos de lint nuevos.
- [ ] **Step 2:** con permiso, pruebas de RLS y Swift. Sin él, declararlas «no comprobado».
- [ ] **Step 3:** buscar datos reales: `git diff main --stat` y lectura del diff de fixtures, pruebas y Changelog.
- [ ] **Step 4:** entregar al usuario la migración, las consultas de verificación de una en una (políticas por tabla y total de tablas) y el orden: migración, luego publicar cuando él lo pida.
