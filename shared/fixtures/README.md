# Fixtures compartidos web ↔ app iOS

Casos de entrada y resultado esperado de las reglas que la web (TypeScript) y la
app iOS (Swift) calculan cada una por su lado. Los leen
`src/lib/finance/fixturesCompartidos.test.ts` (vitest) y los tests de `SaviumCore`.
Si cambias una regla, cambia aquí el caso y los dos lados tienen que seguir pasando.

Convenciones:
- Zona horaria: America/Mexico_City.
- `now`: hora local sin zona (`2026-09-15T12:00:00`).
- Todas las fechas de entrada `YYYY-MM-DD` (transacciones, `fecha_esperada`, `proximo_pago`) son
  días locales: medianoche local (`parseFechaLocal` en la web, `Fechas.diaLocal` en Swift).
- Fechas de salida: día local `YYYY-MM-DD` (`toFechaISO` / `Fechas.isoLocal`).
- `tasas`: MXN por unidad. Importes con tolerancia de 1e-6.
- `inversiones.json` · `capitalCuenta`: saldo inicial y `capital_neto` (aportaciones − retiros,
  vista `saldos_cuentas`) de cada cuenta vinculada; entran en el invertido vía `aportesCuenta`.
- `vencimientos.json` · `casos`: entrada y salida completas del motor (`evaluarVencimientos` / `Vencimientos.evaluar`).
  `hasta` es un día local; `reclamados` va ordenado.
- `anuales.json` · `normalizacion`: contrato del id de los anuales detectados, guardado en `anuales_inactivos`.
  No cambiar sin migrar los datos.
- `patrimonio_separado.json`: filas de la vista `patrimonio_por_divisa` → activos, pasivos, neto y su reparto en
  disponible (efectivo + inversiones − tarjetas), inmuebles netos (bien raíz − hipoteca) y empresas. Los tres suman el neto.
