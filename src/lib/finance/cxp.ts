import { Account, Category, Transaction } from '@/types/finance';
import { CurrencyCode } from './dashboardMetrics';
import { anualesVigentes, groupAnnualPayments } from './annualPayments';
import { finMesAnterior, parseFechaLocal, sumarMeses } from './fechas';
import { evaluarVencimientos } from './vencimientos/cierre';
import type { Decision, LecturaKm, Vencimiento } from './vencimientos/tipos';

export type CxPTipo = 'Suscripción' | 'Pago anual' | 'Recurrente mensual' | 'Tarjeta de crédito' | 'Préstamo' | 'Provisión' | 'Vencimiento';

export interface CxPRow {
  id: string;
  concepto: string;
  tipo: CxPTipo;
  monto: number;
  divisa: CurrencyCode;
  fechaEstimada: Date;
  detalle?: string;
  /** Solo filas 'Provisión': id de la fila en provisiones_cxp (para pagar, editar o borrar). */
  provisionId?: string;
  /** Solo filas 'Provisión': true en la primera ocurrencia, la única que se marca como pagada. */
  esProximoPago?: boolean;
}

export type ProvisionFrecuencia = 'unica' | 'mensual' | 'bimestral' | 'trimestral' | 'semestral' | 'anual';
export type ProvisionEstado = 'pendiente' | 'pagado' | 'cancelado';

/** Fila de provisiones_cxp: pago apartado a mano, sin movimiento asociado. */
export interface CxPProvision {
  id: string;
  concepto: string;
  monto: number;
  divisa: string;
  /** Próximo pago previsto, 'YYYY-MM-DD'. */
  fecha: string;
  frecuencia: ProvisionFrecuencia;
  estado: ProvisionEstado;
  fecha_pago: string | null;
  notas: string | null;
}

export const MESES_POR_FRECUENCIA: Record<Exclude<ProvisionFrecuencia, 'unica'>, number> = {
  mensual: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12,
};

export const ETIQUETA_FRECUENCIA: Record<ProvisionFrecuencia, string> = {
  unica: 'Pago único', mensual: 'Mensual', bimestral: 'Bimestral',
  trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual',
};

/** Fecha que toma una provisión recurrente tras pagar la de `fecha`; null si es de pago único. */
export const siguienteFechaProvision = (fecha: Date, frecuencia: ProvisionFrecuencia): Date | null =>
  frecuencia === 'unica' ? null : sumarMeses(fecha, MESES_POR_FRECUENCIA[frecuencia]);

/** Subconjunto de subscription_services que necesita el cálculo. */
export interface CxPSubscription {
  id: string;
  service_name: string;
  active: boolean;
  frecuencia: string;
  proximo_pago: string;
  ultimo_pago_monto: number;
}

export interface CxPInput {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  subscriptions: CxPSubscription[];
  /** Vencimientos de activos y personales (opcional: sin ellos, solo lo detectado). */
  vencimientos?: { lista: Vencimiento[]; decisiones: Decision[]; lecturas: LecturaKm[] };
  /** Ids de anuales detectados que el usuario desactivó. */
  anualesInactivos?: Set<string>;
  /** Provisiones manuales (opcional: la vista móvil no las usa). */
  provisiones?: CxPProvision[];
  /** Días hacia adelante (30, 60, 90). */
  horizonte: number;
  /** Divisa del perfil: fallback de filas sin divisa y parte de la clave de agrupación de recurrentes. */
  baseCurrency: CurrencyCode;
  now?: Date;
}

const DIA_MS = 1000 * 60 * 60 * 24;

/**
 * Cuentas por pagar estimadas en el horizonte: suscripciones, pagos anuales,
 * recurrentes, tarjetas y préstamos. Devuelve las filas con su divisa (no
 * convierte) ordenadas por fecha estimada. Un único `now` para todas las fuentes.
 */
export const computeCxP = ({
  transactions, categories, accounts, subscriptions, provisiones = [], vencimientos = { lista: [], decisiones: [], lecturas: [] },
  anualesInactivos = new Set(), horizonte, baseCurrency, now = new Date(),
}: CxPInput): CxPRow[] => {
  const limite = new Date(now);
  limite.setDate(now.getDate() + horizonte);
  // Inicio de hoy: un pago previsto para hoy sigue siendo "por pagar" aunque `now` lleve hora.
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Los movimientos del mes en curso no se importan hasta que cierra: la actividad
  // (¿sigue vivo este recurrente/préstamo?) se juzga contra el corte de datos, no contra hoy.
  const corte = finMesAnterior(now);

  // 1) Suscripciones activas próximas al horizonte
  const cxpSuscripciones: CxPRow[] = subscriptions
    .filter((s) => s.active)
    .filter((s) => {
      const px = parseFechaLocal(s.proximo_pago);
      return px >= hoy && px <= limite;
    })
    .map((s) => ({
      id: `sub-${s.id}`,
      concepto: s.service_name,
      tipo: 'Suscripción' as const,
      monto: Number(s.ultimo_pago_monto) || 0,
      divisa: baseCurrency, // subscription_services no guarda divisa → divisa del perfil
      fechaEstimada: parseFechaLocal(s.proximo_pago),
      detalle: s.frecuencia,
    }));

  // Vencimientos: sus movimientos se retiran de lo detectado (anuales y recurrentes) para no contar dos veces.
  const { ocurrencias, reclamados } = evaluarVencimientos({
    vencimientos: vencimientos.lista, decisiones: vencimientos.decisiones, lecturas: vencimientos.lecturas, transacciones: transactions, hasta: limite, now,
  });
  const libres = transactions.filter((t) => !reclamados.has(t.id));

  // 2) Pagos anuales detectados: uno por concepto, con su próxima fecha aunque ya haya pasado.
  const anualCats = categories.filter((c) => {
    const s = `${c.categoria} ${c.subcategoria}`.toLowerCase();
    const esPrestamo = s.includes('préstamo') || s.includes('prestamo') || s.includes('hipoteca');
    return c.frecuencia_seguimiento === 'anual' && c.tipo === 'Gastos' && !esPrestamo;
  });
  const vigentes = anualesVigentes(groupAnnualPayments(anualCats, transactions), { inactivos: anualesInactivos, reclamados, now });
  const cxpAnuales: CxPRow[] = vigentes.filter((g) => g.nextPayment <= limite).map((g) => {
    const varios = vigentes.filter((o) => o.categoryId === g.categoryId).length > 1;
    return {
      id: `anual-${g.id}`,
      concepto: [g.categoryName, g.subcategoryName, ...(varios ? [g.concept] : [])].join(' · '),
      tipo: 'Pago anual',
      monto: Number(g.lastAmount),
      divisa: (g.divisa as CurrencyCode) || baseCurrency,
      fechaEstimada: g.nextPayment,
      detalle: 'Estimado según último pago',
    };
  });

  // 3) Recurrentes — obligaciones fijas ineludibles agrupadas POR SUBCATEGORÍA.
  //    Detecta periodicidad real (mensual, bimensual, trimestral) según el espaciado
  //    entre pagos y usa el promedio de los ÚLTIMOS 2 PAGOS como monto de referencia.
  const cxpRecurrentes: CxPRow[] = [];
  const desde = new Date(now);
  desde.setDate(desde.getDate() - 240); // ventana amplia para captar bimensuales/trimestrales

  const catsById = new Map<string, Category>(categories.map((c) => [c.id, c]));

  // Whitelist: SOLO obligaciones fijas ineludibles.
  const esObligacionFija = (cat: Category) => {
    const c = (cat.categoria || '').toLowerCase();
    const s = (cat.subcategoria || '').toLowerCase();
    if (c === 'hogar' && !s.includes('alquiler') && !s.includes('hipoteca') && !s.includes('servicios hogar') && s !== 'servicios') return true;
    if (c === 'educación' || c === 'educacion') return true;
    if (c === 'servicios' && (s.includes('celular') || s.includes('telefon') || s.includes('internet'))) return true;
    if (c === 'salud' && s.includes('seguro')) return true;
    if (c === 'transporte' && s.includes('seguro')) return true;
    return false;
  };

  // Agrupar por subcategoría + divisa (mismo servicio en distintos países = recurrentes distintos)
  const bySubcat = new Map<string, { txs: Transaction[]; cat: Category; divisa: string }>();
  libres.forEach((t) => {
    if (!t.subcategoriaId || !(t.gasto > 0)) return;
    const fecha = new Date(t.fecha);
    if (fecha < desde) return;
    const cat = catsById.get(t.subcategoriaId);
    if (!cat || cat.tipo !== 'Gastos') return;
    if (!esObligacionFija(cat)) return;
    if (cat.frecuencia_seguimiento === 'anual') return;
    const label = `${cat.categoria} ${cat.subcategoria}`.toLowerCase();
    if (label.includes('suscripc')) return;
    if (label.includes('prestamo') || label.includes('préstamo') || label.includes('hipoteca')) return;

    const divisa = (t.divisa as string) || baseCurrency;
    const key = `${t.subcategoriaId}::${divisa}`;
    const g = bySubcat.get(key) || { txs: [], cat, divisa };
    g.txs.push(t);
    bySubcat.set(key, g);
  });

  bySubcat.forEach(({ txs, cat, divisa }) => {
    const sorted = txs.sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );
    if (sorted.length < 2) return;

    // Detectar periodicidad: mediana de gaps (días) entre pagos consecutivos
    const gaps: number[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const d1 = new Date(sorted[i].fecha).getTime();
      const d2 = new Date(sorted[i + 1].fecha).getTime();
      gaps.push((d1 - d2) / DIA_MS);
    }
    gaps.sort((a, b) => a - b);
    const gapMed = gaps[Math.floor(gaps.length / 2)];

    // Clasificar en 1, 2 o 3 meses
    let periodoMeses = 1;
    let etiqueta = 'mensual';
    if (gapMed >= 75) {
      periodoMeses = 3;
      etiqueta = 'trimestral';
    } else if (gapMed >= 45) {
      periodoMeses = 2;
      etiqueta = 'bimensual';
    }

    const last = sorted[0];
    const lastDate = new Date(last.fecha);
    const diasDesdeUltimo = (corte.getTime() - lastDate.getTime()) / DIA_MS;
    // Tolerancia: 1.5x el periodo esperado (mínimo 45 días para dar margen a mensuales),
    // medida desde el corte de datos
    const tolerancia = Math.max(45, periodoMeses * 30 * 1.5);
    if (diasDesdeUltimo > tolerancia) return;

    // Monto = promedio de los últimos 2 pagos
    const ultimos = sorted.slice(0, 2);
    const monto = ultimos.reduce((s, t) => s + Number(t.gasto), 0) / ultimos.length;

    const nextDate = new Date(lastDate);
    nextDate.setMonth(nextDate.getMonth() + periodoMeses);
    while (nextDate < now) nextDate.setMonth(nextDate.getMonth() + periodoMeses);
    if (nextDate > limite) return;

    cxpRecurrentes.push({
      id: `rec-${cat.id}-${divisa}`,
      concepto: `${cat.categoria} · ${cat.subcategoria}`,
      tipo: 'Recurrente mensual',
      monto,
      divisa: divisa as CurrencyCode,
      fechaEstimada: nextDate,
      detalle: `${etiqueta} · prom. últimos 2`,
    });
  });

  // 4) Tarjetas de crédito con saldo negativo
  const cxpTarjetas: CxPRow[] = accounts
    // Menos de un céntimo de saldo = tarjeta saldada: el arrastre de decimales
    // de los movimientos dejaba tarjetas pagadas apareciendo con "0.00" por pagar.
    .filter((a) => a.tipo === 'Tarjeta de Crédito' && !a.vendida && a.saldoActual <= -0.005)
    .map((a) => {
      // Fecha estimada: 15 días adelante como aproximación
      const nextDate = new Date(now);
      nextDate.setDate(nextDate.getDate() + 15);
      return {
        id: `card-${a.id}`,
        concepto: a.nombre,
        tipo: 'Tarjeta de crédito' as const,
        monto: Math.abs(a.saldoActual),
        divisa: (a.divisa as CurrencyCode) || baseCurrency,
        fechaEstimada: nextDate,
        detalle: 'Saldo pendiente actual',
      };
    });

  // 5) Préstamos (subcategoría contiene "Préstamo" o "Hipoteca")
  const cxpPrestamos: CxPRow[] = [];
  const prestamoCats = categories.filter((c) => {
    const s = `${c.categoria} ${c.subcategoria}`.toLowerCase();
    return c.tipo === 'Gastos' && (s.includes('préstamo') || s.includes('prestamo') || s.includes('hipoteca'));
  });
  prestamoCats.forEach((cat) => {
    const txs = transactions
      .filter((t) => t.subcategoriaId === cat.id && t.gasto > 0)
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
    if (!txs.length) return;
    const last = txs[0];
    const lastDate = new Date(last.fecha);
    const diasDesdeUltimo = (corte.getTime() - lastDate.getTime()) / DIA_MS;
    // Préstamo saldado / inactivo: si al corte de datos el último pago tenía >45 días, no hay compromiso vigente
    if (diasDesdeUltimo > 45) return;
    const nextDate = new Date(lastDate);
    nextDate.setMonth(nextDate.getMonth() + 1);
    while (nextDate < now) nextDate.setMonth(nextDate.getMonth() + 1);
    if (nextDate > limite) return;

    cxpPrestamos.push({
      id: `loan-${cat.id}`,
      concepto: `${cat.categoria} · ${cat.subcategoria}`,
      tipo: 'Préstamo',
      monto: Number(last.gasto),
      divisa: (last.divisa as CurrencyCode) || baseCurrency,
      fechaEstimada: nextDate,
      detalle: 'Cuota estimada',
    });
  });

  // 6) Provisiones manuales pendientes. Una vencida sin marcar sigue contando (el dinero
  //    sigue comprometido); una recurrente aporta cada ocurrencia dentro del horizonte.
  const cxpProvisiones: CxPRow[] = [];
  provisiones
    .filter((p) => p.estado === 'pendiente')
    .forEach((p) => {
      const primera = parseFechaLocal(p.fecha);
      // Cada ocurrencia se cuenta desde la primera: encadenar 31-ene → 28-feb → 28-mar perdería el día 31.
      const ocurrencia = (i: number): Date | null =>
        i === 0 ? primera : p.frecuencia === 'unica' ? null : sumarMeses(primera, MESES_POR_FRECUENCIA[p.frecuencia] * i);
      for (let i = 0, fecha = ocurrencia(0); fecha && fecha <= limite; fecha = ocurrencia(++i)) {
        cxpProvisiones.push({
          id: `prov-${p.id}-${i}`,
          concepto: p.concepto,
          tipo: 'Provisión',
          monto: Number(p.monto),
          divisa: (p.divisa as CurrencyCode) || baseCurrency,
          fechaEstimada: fecha,
          detalle: [ETIQUETA_FRECUENCIA[p.frecuencia], p.notas].filter(Boolean).join(' · '),
          provisionId: p.id,
          esProximoPago: i === 0,
        });
      }
    });

  // 7) Vencimientos sin cubrir. Los dudosos no: su movimiento ya existe.
  const porId = new Map(vencimientos.lista.map((v) => [v.id, v]));
  const cxpVencimientos: CxPRow[] = ocurrencias.flatMap((o) => {
    const v = porId.get(o.vencimientoId)!;
    const fechaEstimada = parseFechaLocal(o.fecha);
    const pendiente = o.estado === 'proximo' || o.estado === 'pendiente_importar' || o.estado === 'vencido';
    if (!pendiente || (v.clase !== 'pago' && v.clase !== 'mantenimiento') || !o.importe || fechaEstimada > limite) return [];
    const mantenimiento = v.clase === 'mantenimiento';
    const detalle = o.estado === 'proximo' ? (mantenimiento ? 'Mantenimiento' : 'Vence el pago') : mantenimiento ? 'Pendiente de hacer' : null;
    return [{
      id: `venc-${v.id}-${o.ocurrencia}`,
      concepto: v.concepto,
      tipo: 'Vencimiento' as const,
      monto: Number(o.importe),
      divisa: (v.divisa as CurrencyCode) || baseCurrency,
      fechaEstimada,
      detalle: detalle === null ? 'Sin ver el pago en lo importado' : detalle + (o.firme ? '' : ' · estimado'),
    }];
  });

  return [...cxpSuscripciones, ...cxpAnuales, ...cxpRecurrentes, ...cxpTarjetas, ...cxpPrestamos, ...cxpProvisiones, ...cxpVencimientos].sort(
    (a, b) => a.fechaEstimada.getTime() - b.fechaEstimada.getTime()
  );
};

/** Umbral en MXN a partir del cual una provisión sale avisada arriba del Dashboard. */
export const UMBRAL_PAGO_GRANDE_MXN = 100_000;

/**
 * Provisiones pendientes cuyo próximo pago, convertido a MXN, llega al umbral.
 * Sin horizonte: un pago grande se avisa aunque falten meses. Ordenadas por fecha.
 */
export const pagosGrandes = (
  provisiones: CxPProvision[],
  aMXN: (monto: number, divisa: string) => number,
  umbral: number = UMBRAL_PAGO_GRANDE_MXN,
): CxPProvision[] =>
  provisiones
    .filter((p) => p.estado === 'pendiente' && aMXN(Number(p.monto), p.divisa) >= umbral)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
