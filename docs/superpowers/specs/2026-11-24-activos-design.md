# «Activos y vencimientos» — diseño

Fecha: 2026-11-24. Estado: alcance aceptado por el usuario («Sí, todo»); documento revisado dos veces por lectores independientes (16 preguntas, resueltas aquí) y aprobado por el usuario el 2026-11-24, con los tres ajustes que pidió tras revisar los textos (texto opcional, vencimientos gemelos y varias subcategorías). El repositorio es público: este documento, las pruebas, las semillas, las capturas y el Changelog no llevan placas, series, pólizas, domicilios ni cuentas prediales reales.

## Intención

El usuario quiere tener en Savium sus activos físicos (coche, moto, casa), pagar a tiempo lo que les toca y programar su mantenimiento. La regla que fijó: **si tiene que interactuar, no le sirve**. Tras una carga inicial, Savium calcula vencimientos, avisa y cierra cada pago cuando aparece en los movimientos importados. También pidió que no haya dos sitios para lo mismo: hoy existe Pagos Anuales.

**Se considera logrado cuando**: cada vencimiento avisa antes; al importar su pago queda cubierto y aparece el siguiente sin clics; cada pago sale una sola vez en cada lista y en cuentas por pagar (CxP); un mantenimiento se programa por tiempo o por kilómetros sin anotar el odómetro; y la web, la web móvil y la App dan el mismo total de CxP con los mismos datos.

**Sería un fracaso aunque funcione** si añade tareas manuales recurrentes evitables, llama «vencido» a lo que solo está pendiente de importar, cierra un pago equivocado sin dejar rastro o deja dos pantallas que parecen la misma.

## Alcance

Dentro: fichas de coche, moto y casa; vencimientos de seguro, tenencia o refrendo, verificación, predial, contrato de renta, seguros personales, documentos y garantías, y otros; mantenimiento programable; pronto pago; aviso de subida al renovar; costo y rendimiento por activo; una sola pantalla «Vencimientos» en lugar de Pagos Anuales; alertas en la web; CxP; paso de pólizas desde «Para mi familia»; copia de seguridad; y los arreglos que la unificación exige.

Fuera: infracciones, hacer pagos, consultar portales o autoridades, PDF y archivos, notificaciones en el iPhone, valor de los vehículos en el patrimonio, avisos de luz, agua e internet (CxP ya los estima), y pantalla de Vencimientos en la App.

## Enfoques considerados

1. **Módulo propio con estado calculado** (elegido). Lo cubierto se deduce de los movimientos en cada carga; solo se guardan las decisiones del usuario. No toca el importador y se corrige solo si un movimiento cambia o se borra.
2. **Escribir el cierre al importar.** Un fallo deja el estado a medias y un movimiento corregido lo desincroniza.
3. **Etiquetas en provisiones y Checklist.** Más rápido, pero sin ficha y con marcado manual.

Para Pagos Anuales: **una pantalla con dos pestañas** (elegido) frente a mantener las dos con referencias cruzadas, que es el doble que el usuario rechaza.

## Datos

Todas las tablas llevan `user_id`, RLS por dueño (`USING` y `WITH CHECK`), las tres políticas restrictivas «Lectores: sin altas / sin cambios / sin bajas» en la misma migración, `REVOKE ALL` a `anon` y `GRANT` a `authenticated` y `service_role`. Las que tienen hijas llevan `UNIQUE (id, user_id)` y las hijas, clave ajena compuesta.

**`activos`** (solo el dueño): `tipo` (`coche` | `moto` | `casa`), `nombre`, `entidad`, `descripcion`, `placa`, `numero_serie`, `cuenta_predial`, `cuenta_id` (cuenta «Bien Raíz», solo casa, `ON DELETE SET NULL`, no suma valor), `aseguradora`, `poliza`, `poliza_hasta`, `suma_asegurada`, `suma_divisa`, `beneficiarios`, `como_reclamar`, `donde_documentos`, `notas`, `archivado`, `created_at`, `updated_at`. Obligatorios: `tipo` y `nombre`. Un seguro por activo.

**`activo_kilometrajes`**: `activo_id`, `fecha`, `km`, `km_anual` (obligatorio en la primera lectura). Única por activo y fecha.

**`activo_reglas`** (solo el dueño): `activo_id`, `categoria_id`, `texto` (opcional), `sentido` (`gasto` | `renta`). Asigna movimientos al costo o a la renta del activo.

**`vencimientos`**: `activo_id` (nulo = personal; si no, `ON DELETE CASCADE`), `clase` (`pago` | `documento` | `mantenimiento` | `cobro`), `tipo` (`seguro`, `tenencia`, `verificacion`, `predial`, `contrato`, `licencia`, `circulacion`, `pasaporte`, `visa`, `garantia`, `mantenimiento`, `renta`, `otro`), `concepto` (sin datos identificativos), `ancla` (`fija` | `ultima_vez`), `fecha` (primer vencimiento, o última vez en `ultima_vez`), `cada_meses` (nulo = único o solo por km), `cada_km`, `ultimo_km` (km en la última vez, si se conoce), `cita` (fecha que sustituye a la calculada), `importe`, `importe_de` (vencimiento para el que es firme; nulo = estimado), `divisa`, `categoria_ids` (una o varias subcategorías; sin clave ajena: una borrada simplemente no coincide), `texto` (opcional), `proveedor`, `pronto_pago` (fecha) y `pronto_pago_de` (vencimiento al que corresponde), `avisos` (días, enteros positivos), `enlace` (solo `https`), `activa` (pausa), `archivado` (lo copia un trigger desde el activo, para que CxP no necesite leer `activos`), `created_at`, `updated_at`.

**`vencimiento_decisiones`**: `vencimiento_id`, `ocurrencia` (fecha), `tipo` (`vinculado` | `rechazado` | `hecho`), `fecha_real`, `transaccion_id` (`ON DELETE CASCADE`; nulo solo en `hecho`). Una sola `vinculado` o `hecho` por vencimiento y ocurrencia; un rechazo por combinación. Un movimiento solo puede estar en varias si son de mantenimiento; lo vigila la lógica, no la base.

**`anuales_inactivos`**: `grupo_id` (el id actual de `groupAnnualPayments`). Con `id` y `UNIQUE (user_id, grupo_id)`, como `alert_dismissals`. Para todas las cuentas. En la primera carga se suben los de `localStorage` y, si se guardan bien, se borran de ahí. El orden manual de `localStorage` desaparece.

**Lectora.** El usuario pidió que vea las mismas cifras que él (`20261014130000_lectores_ven_lo_mismo.sql`). Recibe `SELECT` en `vencimientos`, `vencimiento_decisiones`, `activo_kilometrajes` y `anuales_inactivos`, que alimentan CxP; nada en `activos` ni `activo_reglas`. La pantalla no entra en `RUTAS_LECTORA` y no se le calculan alertas de vencimientos.

**Acceso.** La pestaña «Por activo», crear vencimientos y sus alertas van con `esAdmin`. Los amigos ven «Por fecha» con los anuales detectados, como hoy en Pagos Anuales. CxP lee por `datosId`.

## Cálculo

Lógica pura, sin React ni Supabase, con `now` como parámetro y fechas locales. Constantes con nombre.

**Ocurrencias de ancla fija.** Desde `fecha`, sumando el periodo siempre a partir de la primera. Las de 24 meses antes solo reconocen pagos viejos; nunca avisan. `cita` sustituye a la primera ocurrencia sin cubrir y deja de contar cuando esta se cubre.

**Ocurrencia de ancla `ultima_vez`** (mantenimiento). Solo hay una abierta: la última vez (decisión, movimiento o `fecha`) más `cada_meses`, o la fecha en que se estima alcanzar `ultimo_km + cada_km`, la que llegue antes. El km de una vez posterior es la lectura de ese día o el estimado.

**Kilometraje.** Ritmo: diferencia entre las dos últimas lecturas si distan 90 días o más; si no, `km_anual / 365`. Km de un día = última lectura + ritmo × días. Siempre se muestra como «estimados». Sin lecturas, `cada_km` no actúa y la ficha lo dice. Una lectura menor que otra anterior se rechaza al guardarla.

**Candidato.** Gasto mayor que cero (ingreso, en `cobro`), una de sus subcategorías, misma divisa, contiene todas las palabras de `texto` si lo hay (sin mayúsculas, acentos ni signos) y cae en la ventana: en ancla fija, del menor de 60 días o medio periodo antes hasta medio periodo después (máximo 120 días); en única, 60 antes y 120 después. Dos ventanas seguidas no se solapan; la frontera va a la anterior. En mantenimiento, del menor de 90 días o medio periodo antes de la fecha, y nunca antes de 30 días tras la última vez, sin límite posterior; si solo va por km, 90 días. Los movimientos anteriores a la carga inicial no cierran mantenimiento. Sin subcategoría no hay candidatos. Sin `texto` solo hay cierre automático si ningún vencimiento de otro grupo, sin archivar, vigila esa subcategoría y divisa; si no, todo queda por confirmar.

**Gemelos.** Son los vencimientos con la misma clase, divisa, texto normalizado y subcategorías (por ejemplo, el refrendo de dos vehículos). Se emparejan juntos: si hay tantos pagos como ocurrencias enlazadas por sus ventanas y un único reparto óptimo, se cubren todas. El óptimo minimiza la diferencia relativa con las referencias y, en empate, la distancia en días; solo valen parejas dentro del margen. Con más de seis, distinto número o empate, quedan por confirmar. Tras confirmar una vez, los importes ya distinguen.

**Cierre.** Se procesa del más antiguo al más nuevo:

1. Mandan las decisiones: `vinculado` y `hecho` cubren; `rechazado` elimina esa pareja.
2. Queda **cubierto** si hay un solo candidato (o el reparto de gemelos es único), no lo es de otro grupo y su importe está en margen de la referencia: ±35 % en pagos y cobros; del 50 % al 200 % en mantenimiento.
3. Con varios candidatos, uno compartido, importe fuera de margen o sin referencia, queda **por confirmar**.

En pagos y cobros cada movimiento cubre una sola ocurrencia. En mantenimiento se recorre en orden de fecha: el primer cargo que encaja con una sola tarea y está en margen la cierra; si uno es dudoso, los siguientes solo se añaden como candidatos. Un cargo puede cubrir varias tareas del mismo activo: se pregunta una vez, con las pendientes marcadas. Si encaja con dos activos, primero se elige el activo. Un cargo que no encaja con ninguna tarea solo suma al costo.

La referencia es el importe firme de esa ocurrencia; si no, el de la última cubierta; si no, `importe`. El siguiente importe sigue ese orden y lleva «estimado» salvo que sea firme. Al confirmar se elige la ocurrencia propuesta o la anterior sin cubrir. Riesgo aceptado: un cargo ajeno con misma subcategoría, texto, ventana e importe parecido cerraría el pago; por eso cada cierre se ve con su movimiento y se puede deshacer, lo que guarda un `rechazado`.

**Estados**, con el corte de importación (`finMesAnterior`): *próximo*; *pendiente de importar* (pasó, pero después del corte); *vencido* (anterior o igual al corte, hasta 90 días antes de él); *sin confirmar* (más antiguo, solo en la ficha). `documento` y mantenimiento sin subcategorías no esperan importación: pasada la fecha están *vencidos* hasta «Hecho», que en documentos pide la nueva fecha. El mantenimiento vencido no caduca.

**Movimientos reclamados**: los que cubren (también históricos), los candidatos por confirmar y los que coinciden en subcategoría, divisa y texto con un vencimiento de pago o mantenimiento, aunque esté en pausa o archivado; salvo los rechazados. Incluir los que solo coinciden evita que una serie a medias deje un recurrente fantasma.

Si se borra un movimiento, se borran sus decisiones. Si se reimporta después, se evalúa de nuevo y un rechazo anterior no se recuerda: riesgo aceptado, visible en el historial.

## Pantalla «Vencimientos»

Ruta `/vencimientos`; `/pagos-anuales` redirige. Sustituye a Pagos Anuales en el menú, con el número de vencidos y por confirmar. Escritorio; en móvil, `SoloEscritorio`, como hoy.

**Por fecha**: vencimientos y anuales detectados no reclamados, ordenados por fecha, sin orden manual. Cada detectado ofrece desactivar y, al administrador, «Convertir», que abre el alta con sus datos; el historial se conserva porque sale de los mismos movimientos. El total anual suma pagos y anuales detectados activos, anualizados y convertidos a la divisa del perfil; el mantenimiento va en una cifra aparte. «Vencido» se juzga con el corte y los grupos viejos se retiran.

**Por activo**: ficha con datos, vencimientos, mantenimiento, historial, costo y rendimiento.

```text
Coche · 41,300 km estimados                 Costo 12 meses: 96,200
  Seguro              12 dic     18,400 est.
  Refrendo            31 mar      1,000 est.   pronto pago hasta 31 ene
  Servicio mayor      15 mar      4,500 est.   12 meses o 10,000 km
Casa                             Renta − gastos 12 meses: 310,000
  Predial             31 mar      6,200 est.   pronto pago hasta 31 ene
  Aire acondicionado  20 abr (cita)  1,800 est.
  Contrato            31 ene 2028
Por confirmar (1): cargo de taller de 5,100 → [x] Servicio mayor  [ ] Frenos
```

Cifras inventadas. En mantenimiento se puede crear, editar, dar cita única, posponer (mueve `cita`), pausar (`activa`), marcar «Hecho» y añadir una lectura. Los intervalos salen del manual o de la garantía que entregue el usuario; para la casa se ofrece una lista sin plazos. Nunca se inventa un intervalo. Un activo archivado no avisa ni entra en CxP; sus movimientos siguen reclamados. Borrar pide confirmación. Si el seguro se cubre y `poliza_hasta` quedó atrás, la ficha dice «Póliza nueva por cargar».

**Costo y rendimiento.** Últimos 12 meses cerrados. Suma los movimientos reclamados por sus vencimientos y los de sus reglas, una vez cada uno; si un movimiento encaja con dos activos queda «sin asignar», a la vista. Los reembolsos restan como en `reembolsos.ts`. Rendimiento, solo con regla de renta: renta menos gastos. Cuenta lo que pasa por los movimientos del usuario, sin ajustar copropiedad, impuestos ni valor del inmueble; la pantalla lo dice.

## Alertas

Tipo `vencimiento`, solo para el dueño. Una por ocurrencia, la del aviso más cercano ya alcanzado según `avisos`: por defecto 60, 30, 15 y 3 días; mantenimiento, 30 y 7. La clave lleva vencimiento, ocurrencia y aviso. En *pendiente de importar* sigue el último aviso, con la misma clave y el texto «venció hace N días; sin ver el pago en lo importado». *Vencido* y *por confirmar* tienen clave propia. Gravedad alta en *vencido* y a 3 días o menos; media en el resto.

Además: **pronto pago**, a 30, 15 y 3 días de su fecha; para la siguiente ocurrencia se traslada un periodo y dice «fecha por revisar». **Subida**: al cubrirse un pago, si supera al anterior por más de 1 % (`subscriptionIncreaseRatio`); no en mantenimiento. **Renta**: un `cobro` avisa solo al estar *vencido*; no entra en cuentas por cobrar ni sustituye a Ingresos Recurrentes.

Las alertas de pago anual omiten los grupos cuyo último movimiento está reclamado y enlazan a `/vencimientos`. «Ya lo pagué» guarda `hecho`. Si las tablas faltan o la consulta falla, no hay alertas nuevas y el resto funciona.

## CxP

Las filas son de tipo «Vencimiento». Entran ocurrencias de `pago` y `mantenimiento` con importe, sin cubrir, dentro del horizonte, más las *pendientes de importar* y *vencidas*; no las *por confirmar*, los documentos ni los cobros. Los movimientos reclamados se retiran de las fuentes de anuales y recurrentes; lo demás no cambia.

**Anuales detectados.** `computeCxP` toma hoy un solo pago por subcategoría (`src/lib/finance/cxp.ts:118-141`): con dos seguros falta uno. Pasa a `groupAnnualPayments`, una fila por concepto, sin los inactivos ni los que vencieron más de 30 días antes del corte (`annualDaysOverdue`); dentro de ese margen, con su fecha original. Es intencional: un anual sin pagar deja de rodar sin límite. Préstamos e hipotecas siguen excluidos. Un anual detectado deja de contar a los 30 días del corte y un vencimiento a los 90, porque el segundo lo declaró el usuario.

El id del grupo (`normalizeAnnualConcept`) pasa a ser un contrato entre web y App: no se cambia la normalización y los fixtures cubren acentos, ñ, años, fechas, signos y el corte a 30 caracteres.

Una provisión manual de lo mismo no se detecta sola: la carga inicial lista las que se solapan y su SQL las cancela con aprobación; no se da por hecha hasta comprobar el total.

Cambian `computeCxP`, `CxP.tsx`, `PorPagarMovil.tsx` y `PorPagar.swift` con su lectura de datos. Los fixtures compartidos prueban lo mismo en ambos lados, así que el motor completo (ocurrencias, ventanas, cierre, kilometraje e inactivos) se porta a Swift en la misma entrega que en TypeScript. La App publicada muestra el cálculo antiguo hasta su siguiente versión; subirla a Apple es del usuario.

## «Para mi familia»

Las pólizas de coche, moto y casa pasan a su activo con «Mover a Activos»: se guarda en el activo y solo entonces se quita del documento, con el control de conflictos actual; si falla, queda en los dos y se avisa. `tipo` va a `notas`. Si el activo ya tiene póliza, pide confirmar. La página las muestra en solo lectura. Vida y gastos médicos siguen ahí; sus avisos son vencimientos personales.

La lista de pagos usa vencimientos de `pago` periódicos más anuales detectados no reclamados, con clave `venc:<id>`. Si un vencimiento no tiene decisión propia, hereda la de `anual:<grupo>` cuyo último movimiento reclama; no se escribe nada. `notasHuerfanas` reconoce la clave nueva.

## Carga inicial

El usuario entrega pólizas, recibos, manuales y kilometraje. El asistente prepara un SQL con su `user_id` explícito, fuera del repositorio, que el usuario revisa y ejecuta en SAVIUM APP; después se borra. Incluye importes de referencia para que el primer cierre no pregunte. Nada se escribe en producción sin su aprobación.

## Copia de seguridad

Se regeneran los tipos y se añaden, tras `transacciones` y con los padres antes: `activos`, `activo_kilometrajes`, `activo_reglas`, `vencimientos`, `vencimiento_decisiones`, `anuales_inactivos`, todas con clave `id`. Sigue siendo JSON sin cifrar; cifrarla es un trabajo aparte recomendado.

## Entregas

Cada una tiene su plan y se puede publicar sola.

1. **Textos y Checklist.** Con permiso y en solo lectura, comprobar si seguro, tenencia, predial, verificación, taller, mantenimiento de casa y renta se reconocen por subcategoría y texto; ningún texto real entra al repositorio. Migración con las políticas restrictivas que faltan en `checklist_items` (`20261014120000_lectores_sin_escritura.sql:9`).
2. **Vencimientos.** Una migración con las seis tablas, motor con kilometraje incluido en TypeScript y Swift, pantalla «Por fecha», alertas, CxP, inactivos, arreglos de Pagos Anuales y lista de pagos de «Para mi familia».
3. **Activos.** Fichas, pólizas, costo y rendimiento, y primera carga.
4. **Mantenimiento.** Pantalla de tareas y lecturas, confirmación de varias tareas y segunda carga.
5. **App.** Lectura de las tablas y versión nueva; el motor ya está portado.

Las migraciones las ejecuta el usuario antes de publicar el código; este tolera que falten (`42P01`, `PGRST205`). Un push a `main` publica la web: solo cuando él lo pide, con su entrada en el Changelog.

## Pruebas

Fechas (31 de enero, bisiestos); ventanas y fronteras; un candidato, varios, compartido, fuera de margen y sin referencia; deshacer; mensualidad tardía; movimiento borrado; corte y estados; documentos; cita, posponer y pausa; tiempo contra km; ritmo con una, dos y lecturas cercanas; un cargo con varias tareas; taller común a dos activos; pronto pago y subida; costo sin doble conteo y sin asignar; reembolsos; detectado reclamado; inactivos migrados; herencia en «Para mi familia». CxP con dos seguros, grupo viejo con otro texto e inactivo, en fixtures que pasan en TypeScript y Swift. Permisos en Postgres local o rama de prueba, nunca en producción: dueño, amigo, lectora y anónimo. Interfaz con datos ficticios en local, claro y oscuro.

## A criterio de quien construye

Nombres de componentes y hooks, distribución fina, textos menores, división en commits y dónde se memoriza el cálculo.

## Mis decisiones, para corregir

Avisos y márgenes; 90 días de *vencido*; un seguro por activo; la lectora ve importes y kilometraje, no fichas; amigos sin alta de vencimientos; sin orden manual; el mantenimiento entra en CxP con su costo estimado; la carga no espera a la App; y las pólizas se mueven con un clic cada una.

Preguntas que un lector puede tener: cómo se paga un seguro en mensualidades (`cada_meses` 1; la vigencia queda en `poliza_hasta`), qué pasa con una reparación no planeada (solo suma al costo) y cuánto tarda la construcción (sin estimar).
