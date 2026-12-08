import { AnnualPaymentGroup, anualesVigentes, normalizeAnnualConcept } from '../annualPayments';
import { finMesAnterior, toFechaISO } from '../fechas';
import { Evaluacion, EstadoOcurrencia, normalizarTexto, OcurrenciaEvaluada } from './cierre';
import { Decision, Vencimiento } from './tipos';

export interface PagoHistorial {
  ocurrencia: string;
  fecha: string;
  importe: number | null;
  movimientoId: string | null;
  /** Decisión que lo cerró; null = se cerró solo. */
  decisionId: string | null;
}

export interface FilaVencimiento {
  id: string;
  fecha: string;
  concepto: string;
  importe: number | null;
  divisa: string;
  firme: boolean;
  estado: EstadoOcurrencia | 'inactivo';
  historial: PagoHistorial[];
  /** Uno de los dos: vencimiento declarado o anual detectado. */
  vencimiento?: Vencimiento;
  ocurrencia?: OcurrenciaEvaluada;
  grupo?: AnnualPaymentGroup;
}

export interface DatosVencimientos {
  vencimientos: Vencimiento[];
  evaluacion: Evaluacion;
  grupos: AnnualPaymentGroup[];
  inactivos: Set<string>;
  now: Date;
}

const historialDe = (v: Vencimiento, { evaluacion }: DatosVencimientos): PagoHistorial[] =>
  evaluacion.ocurrencias
    .filter(o => o.vencimientoId === v.id && o.estado === 'cubierto')
    .map(o => ({
      ocurrencia: o.ocurrencia, fecha: o.hechoEl ?? o.fecha, importe: o.importeCubierto, movimientoId: o.cubiertoPor,
      decisionId: o.decisionId,
    }))
    .sort((a, b) => b.ocurrencia.localeCompare(a.ocurrencia));

/**
 * Una lista con todo lo que vence: vencimientos (lo atrasado y lo siguiente) y anuales detectados que no
 * pertenecen a ninguno. Los cubiertos sin siguiente y los inactivos van marcados; los archivados no salen.
 */
export const filasPorFecha = (d: DatosVencimientos): FilaVencimiento[] => {
  const filas: FilaVencimiento[] = [];
  for (const v of d.vencimientos) {
    if (v.archivado) continue;
    const base = { concepto: v.concepto, divisa: v.divisa, vencimiento: v, historial: historialDe(v, d) };
    if (!v.activa) {
      filas.push({ ...base, id: v.id, fecha: v.fecha, importe: v.importe, firme: false, estado: 'inactivo' });
      continue;
    }
    const suyas = d.evaluacion.ocurrencias.filter(o => o.vencimientoId === v.id);
    const abiertas = suyas.filter(o => o.estado !== 'cubierto' && o.estado !== 'sin_confirmar');
    const proxima = abiertas.find(o => o.estado === 'proximo');
    const visibles = abiertas.filter(o => o.estado !== 'proximo' || o === proxima);
    for (const o of visibles.length > 0 ? visibles : suyas.slice(-1)) {
      filas.push({ ...base, id: `${v.id}:${o.ocurrencia}`, fecha: o.fecha, importe: o.importe, firme: o.firme, estado: o.estado, ocurrencia: o });
    }
  }
  const hoy = toFechaISO(d.now), corte = toFechaISO(finMesAnterior(d.now));
  for (const g of anualesVigentes(d.grupos, { inactivos: new Set(), reclamados: d.evaluacion.reclamados, now: d.now })) {
    const fecha = toFechaISO(g.nextPayment);
    filas.push({
      id: g.id, fecha, concepto: g.concept || `${g.categoryName} · ${g.subcategoryName}`, importe: g.lastAmount, divisa: g.divisa, firme: false, grupo: g,
      estado: d.inactivos.has(g.id) ? 'inactivo' : fecha >= hoy ? 'proximo' : fecha > corte ? 'pendiente_importar' : 'vencido',
      historial: g.history.map(h => ({ ocurrencia: toFechaISO(h.date), fecha: toFechaISO(h.date), importe: h.amount, movimientoId: null, decisionId: null })),
    });
  }
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
};

/** Lo que cuesta un año, en la divisa a la que convierta `convertir`. Los pagos únicos no se anualizan. */
export const totalAnual = (d: DatosVencimientos, convertir: (importe: number, divisa: string) => number): { pagos: number; mantenimiento: number } => {
  const total = { pagos: 0, mantenimiento: 0 };
  for (const v of d.vencimientos) {
    if (!v.activa || v.archivado || !v.cada_meses || (v.clase !== 'pago' && v.clase !== 'mantenimiento')) continue;
    const ultima = d.evaluacion.ocurrencias.filter(o => o.vencimientoId === v.id).at(-1);
    total[v.clase === 'pago' ? 'pagos' : 'mantenimiento'] += convertir((ultima?.importe ?? v.importe ?? 0) * (12 / v.cada_meses), v.divisa);
  }
  for (const g of anualesVigentes(d.grupos, { inactivos: d.inactivos, reclamados: d.evaluacion.reclamados, now: d.now })) {
    total.pagos += convertir(g.lastAmount, g.divisa);
  }
  return total;
};

/** Anual detectado del que viene un vencimiento: el único que cumple su subcategoría, divisa y texto. */
export const grupoDeVencimiento = (v: Pick<Vencimiento, 'categoria_ids' | 'divisa' | 'texto'>, grupos: AnnualPaymentGroup[]): string | null => {
  const palabras = normalizarTexto(v.texto ?? '').split(' ').filter(Boolean);
  const suyos = grupos.filter(g => {
    const del = new Set(normalizarTexto(g.concept).split(' '));
    return v.categoria_ids.includes(g.categoryId) && g.divisa === v.divisa && palabras.every(p => del.has(p));
  });
  return suyos.length === 1 ? suyos[0].id : null;
};

/** Lo que pide atención: vencidos y por confirmar. */
export const insigniaVencimientos = (e: Evaluacion): number =>
  e.ocurrencias.filter(o => o.estado === 'vencido' || o.estado === 'por_confirmar').length;

/** Lo que se cerró solo, como decisiones: se guarda antes de editar un vencimiento para que el cambio no lo reabra. */
export const cierresPorFijar = (vencimientoId: string, e: Evaluacion): Omit<Decision, 'id'>[] =>
  e.ocurrencias
    .filter(o => o.vencimientoId === vencimientoId && o.cubiertoPor !== null && o.decisionId === null)
    .map(o => ({ vencimiento_id: vencimientoId, ocurrencia: o.ocurrencia, tipo: 'vinculado', fecha_real: null, transaccion_id: o.cubiertoPor }));

/** Palabras sin números, presentes en todos los pagos del grupo y dentro del trozo que lo identifica. */
const palabrasEstables = (g: AnnualPaymentGroup): string[] => {
  const concepto = normalizeAnnualConcept(g.concept);
  const trozo = concepto.split(' ');
  if (concepto.length >= 30) trozo.pop(); // la última puede estar cortada
  const pagos = g.history.map(h => new Set(normalizarTexto(h.comment).split(' ')));
  return trozo.map(normalizarTexto).filter(p => p && !p.includes(' ') && !/\d/.test(p) && pagos.every(del => del.has(p)));
};

/** Datos de un vencimiento a partir de un anual detectado. */
export const desdeDetectado = (g: AnnualPaymentGroup) => {
  const texto = palabrasEstables(g).join(' ');
  return {
    activo_id: null, clase: 'pago' as const, tipo: 'otro', concepto: g.concept || g.subcategoryName, ancla: 'fija' as const,
    fecha: toFechaISO(g.nextPayment), cada_meses: 12, cada_km: null, ultimo_km: null, cita: null, importe: g.lastAmount, importe_de: null, divisa: g.divisa,
    categoria_ids: [g.categoryId], texto: texto || null, sumar_texto: null, proveedor: null, pronto_pago: null, pronto_pago_de: null, avisos: [60, 30, 15, 3], enlace: null, activa: true,
  };
};
