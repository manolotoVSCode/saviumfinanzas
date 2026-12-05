/**
 * Agenda de «Hoy»: lo que viene en los próximos días, de todas las pantallas, en una sola lista por día.
 * Pagos (CxP, que ya incluye vencimientos de pago y mantenimiento), cobros, vencimientos de documento y de cobro,
 * documentos que vencen, cumpleaños de la familia y tareas del Checklist con fecha.
 */
import type { CxPRow } from '@/lib/finance/cxp';
import type { ChecklistItem } from '@/lib/finance/checklist';
import type { OcurrenciaEvaluada } from '@/lib/finance/vencimientos/cierre';
import type { Vencimiento } from '@/lib/finance/vencimientos/tipos';
import { toFechaISO } from '@/lib/finance/fechas';
import { Documento, Persona, tituloDocumento } from '@/lib/documentos/tipos';

export type TipoEvento = 'pago' | 'cobro' | 'vencimiento' | 'documento' | 'cumpleanos' | 'tarea';

export interface EventoAgenda {
  id: string;
  /** 'YYYY-MM-DD' local. */
  fecha: string;
  tipo: TipoEvento;
  titulo: string;
  detalle?: string;
  monto?: number;
  divisa?: string;
  /** Pantalla donde se resuelve. */
  href: string;
}

/** Subconjunto de pendientes (CxC) que usa la agenda. */
export interface CobroPendiente {
  id: string;
  concepto: string;
  monto_esperado: number;
  monto_cobrado: number;
  divisa: string;
  fecha_esperada: string | null;
  estado: 'pendiente' | 'cobrado_parcial' | 'cobrado' | 'cancelado';
}

export interface EntradaAgenda {
  now: Date;
  /** Días a mostrar contando hoy. */
  dias: number;
  pagos: CxPRow[];
  cobros: CobroPendiente[];
  vencimientos: Vencimiento[];
  ocurrencias: OcurrenciaEvaluada[];
  documentos: Documento[];
  personas: Persona[];
  tareas: ChecklistItem[];
}

/** Próximo cumpleaños en o después de `desde`. El 29 de febrero se celebra el 28 en años no bisiestos. */
export function proximoCumpleanos(nacimiento: string, desde: Date): { fecha: Date; edad: number } {
  const [a, m, d] = nacimiento.split('-').map(Number);
  const en = (anio: number) => {
    const ultimoDia = new Date(anio, m, 0).getDate();
    return new Date(anio, m - 1, Math.min(d, ultimoDia));
  };
  const hoy = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  let fecha = en(hoy.getFullYear());
  if (fecha < hoy) fecha = en(hoy.getFullYear() + 1);
  return { fecha, edad: fecha.getFullYear() - a };
}

const ORDEN_TIPO: Record<TipoEvento, number> = { cumpleanos: 0, documento: 1, vencimiento: 2, pago: 3, cobro: 4, tarea: 5 };

export function construirAgenda(e: EntradaAgenda): EventoAgenda[] {
  const hoy = new Date(e.now.getFullYear(), e.now.getMonth(), e.now.getDate());
  const fin = new Date(hoy);
  fin.setDate(hoy.getDate() + e.dias - 1);
  const desde = toFechaISO(hoy);
  const hasta = toFechaISO(fin);
  const dentro = (iso: string | null | undefined): iso is string => !!iso && iso >= desde && iso <= hasta;
  const eventos: EventoAgenda[] = [];

  for (const p of e.pagos) {
    const fecha = toFechaISO(p.fechaEstimada);
    if (!dentro(fecha)) continue;
    eventos.push({ id: `pago-${p.id}`, fecha, tipo: 'pago', titulo: p.concepto, detalle: p.detalle ? `${p.tipo} · ${p.detalle}` : p.tipo, monto: p.monto, divisa: p.divisa, href: '/cxp' });
  }

  for (const c of e.cobros) {
    if ((c.estado !== 'pendiente' && c.estado !== 'cobrado_parcial') || !dentro(c.fecha_esperada)) continue;
    const falta = Number(c.monto_esperado) - Number(c.monto_cobrado ?? 0);
    eventos.push({ id: `cobro-${c.id}`, fecha: c.fecha_esperada, tipo: 'cobro', titulo: c.concepto, detalle: c.estado === 'cobrado_parcial' ? 'Cobro parcial: falta el resto' : 'Por cobrar', monto: falta, divisa: c.divisa, href: '/pendientes' });
  }

  // Pagos y mantenimientos ya vienen en CxP; aquí solo los vencimientos de documento y de cobro.
  const porId = new Map(e.vencimientos.map(v => [v.id, v]));
  for (const o of e.ocurrencias) {
    const v = porId.get(o.vencimientoId);
    if (!v || v.archivado || !v.activa || (v.clase !== 'documento' && v.clase !== 'cobro')) continue;
    if (o.estado !== 'proximo' || !dentro(o.fecha)) continue;
    eventos.push({
      id: `venc-${v.id}-${o.ocurrencia}`, fecha: o.fecha, tipo: 'vencimiento', titulo: v.concepto,
      detalle: v.clase === 'cobro' ? 'Cobro programado' : 'Renovación',
      ...(o.importe ? { monto: Number(o.importe), divisa: v.divisa } : {}),
      href: '/vencimientos',
    });
  }

  const nombre = new Map(e.personas.map(p => [p.id, p.nombre]));
  for (const d of e.documentos) {
    if (!dentro(d.vence)) continue;
    eventos.push({ id: `doc-${d.id}`, fecha: d.vence, tipo: 'documento', titulo: `Vence ${tituloDocumento(d)}`, detalle: nombre.get(d.persona_id), href: '/documentos' });
  }

  for (const p of e.personas) {
    if (!p.nacimiento) continue;
    const { fecha, edad } = proximoCumpleanos(p.nacimiento, hoy);
    const iso = toFechaISO(fecha);
    if (!dentro(iso)) continue;
    eventos.push({ id: `cumple-${p.id}`, fecha: iso, tipo: 'cumpleanos', titulo: `Cumpleaños de ${p.nombre.split(' ')[0]}`, detalle: `Cumple ${edad}`, href: '/documentos' });
  }

  for (const t of e.tareas) {
    if (t.completada || !dentro(t.fecha)) continue;
    eventos.push({ id: `tarea-${t.id}`, fecha: t.fecha, tipo: 'tarea', titulo: t.texto, detalle: t.repetir === 'mensual' ? 'Cada mes' : undefined, href: '/checklist' });
  }

  return eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo] || a.titulo.localeCompare(b.titulo));
}

/** Agrupa por día, en orden. */
export function porDia(eventos: EventoAgenda[]): { fecha: string; eventos: EventoAgenda[] }[] {
  const grupos: { fecha: string; eventos: EventoAgenda[] }[] = [];
  for (const ev of eventos) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.fecha === ev.fecha) ultimo.eventos.push(ev);
    else grupos.push({ fecha: ev.fecha, eventos: [ev] });
  }
  return grupos;
}
