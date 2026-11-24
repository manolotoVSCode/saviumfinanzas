import type { Alert } from '../alerts';
import { parseFechaLocal, sumarMeses, toFechaISO } from '../fechas';
import type { Evaluacion, OcurrenciaEvaluada } from './cierre';
import { diasEntre } from './ocurrencias';
import { REGLAS, Vencimiento } from './tipos';

const AVISOS_PRONTO_PAGO = [30, 15, 3];
const DIAS_ALTA = 3;

const enDias = (n: number) => (n === 0 ? 'hoy' : `en ${n} ${n === 1 ? 'día' : 'días'}`);
const haceDias = (n: number) => `hace ${n} ${n === 1 ? 'día' : 'días'}`;
const importe = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** El aviso más cercano ya alcanzado. */
const alcanzado = (avisos: number[], dias: number) => [...avisos].sort((a, b) => a - b).find(a => dias <= a);

/** Fecha de pronto pago de una ocurrencia; la de periodos siguientes se traslada y queda por revisar. */
const prontoPago = (v: Vencimiento, ocurrencia: string): { fecha: string; porRevisar: boolean } | null => {
  if (!v.pronto_pago || !v.pronto_pago_de) return null;
  if (v.pronto_pago_de === ocurrencia) return { fecha: v.pronto_pago, porRevisar: false };
  if (!v.cada_meses || ocurrencia < v.pronto_pago_de) return null;
  const [a, b] = [parseFechaLocal(v.pronto_pago_de), parseFechaLocal(ocurrencia)];
  const meses = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  return { fecha: toFechaISO(sumarMeses(parseFechaLocal(v.pronto_pago), meses)), porRevisar: true };
};

/** Alertas de vencimientos: aviso previo, vencido, por confirmar, pronto pago y subida al renovar. */
export const vencimientoAlerts = ({ vencimientos, evaluacion, now }: { vencimientos: Vencimiento[]; evaluacion: Evaluacion; now: Date }): Alert[] => {
  const hoy = toFechaISO(now);
  const porId = new Map(vencimientos.map(v => [v.id, v]));

  const alerta = (v: Vencimiento, o: OcurrenciaEvaluada, sufijo: string, detail: string, severity: Alert['severity'], fecha = o.fecha, amount = o.importe ?? undefined): Alert => ({
    key: `venc:${v.id}:${o.ocurrencia}:${sufijo}`, type: 'vencimiento', title: v.concepto, detail, amount, currency: v.divisa,
    date: parseFechaLocal(fecha), href: '/vencimientos', severity,
  });

  const salida: Alert[] = [];
  for (const o of evaluacion.ocurrencias) {
    const v = porId.get(o.vencimientoId);
    if (!v) continue;
    const dias = diasEntre(hoy, o.fecha);

    if (o.estado === 'vencido') {
      salida.push(alerta(v, o, 'vencido', v.clase === 'cobro' ? `No se ve el cobro de ${haceDias(-dias)}` : `Venció ${haceDias(-dias)}`, 'alta'));
      continue;
    }
    if (v.clase === 'cobro') continue;
    if (o.estado === 'por_confirmar') {
      salida.push(alerta(v, o, 'confirmar', o.candidatos.length === 1 ? 'Hay un movimiento que puede ser este pago: confírmalo' : `Hay ${o.candidatos.length} movimientos que pueden ser este pago: confírmalo`, 'media'));
    } else if (o.estado === 'pendiente_importar') {
      const ultimo = v.avisos.length > 0 ? Math.min(...v.avisos) : undefined;
      if (ultimo !== undefined) salida.push(alerta(v, o, String(ultimo), `Venció ${haceDias(-dias)}; sin ver el pago en lo importado`, 'media'));
    } else if (o.estado === 'proximo') {
      const aviso = alcanzado(v.avisos, dias);
      if (aviso !== undefined) {
        const estimado = o.importe !== null && !o.firme ? ' · importe estimado' : '';
        salida.push(alerta(v, o, String(aviso), `${v.clase === 'mantenimiento' ? 'Toca' : 'Vence'} ${enDias(dias)}${estimado}`, dias <= DIAS_ALTA ? 'alta' : 'media'));
      }
      const pronto = v.clase === 'pago' ? prontoPago(v, o.ocurrencia) : null;
      const faltan = pronto ? diasEntre(hoy, pronto.fecha) : -1;
      const avisoPronto = faltan >= 0 ? alcanzado(AVISOS_PRONTO_PAGO, faltan) : undefined;
      if (pronto && avisoPronto !== undefined) {
        salida.push(alerta(v, o, `pronto:${avisoPronto}`, `Pronto pago: termina ${enDias(faltan)}${pronto.porRevisar ? ' (fecha por revisar)' : ''}`, faltan <= DIAS_ALTA ? 'alta' : 'media', pronto.fecha));
      }
    }
  }

  // Subida: solo la última vez que se pagó, contra la anterior.
  for (const v of vencimientos) {
    if (v.clase !== 'pago') continue;
    const pagadas = evaluacion.ocurrencias.filter(o => o.vencimientoId === v.id && o.importeCubierto !== null).sort((a, b) => a.ocurrencia.localeCompare(b.ocurrencia));
    const [antes, ahora] = pagadas.slice(-2);
    if (!ahora || ahora.ocurrencia < v.fecha || ahora.importeCubierto! <= antes.importeCubierto! * REGLAS.subida + 1e-9) continue;
    const pct = (ahora.importeCubierto! / antes.importeCubierto! - 1) * 100;
    salida.push(alerta(v, ahora, 'subida', `Subió de ${importe(antes.importeCubierto!)} a ${importe(ahora.importeCubierto!)} ${v.divisa} (+${pct.toFixed(1)}%)`, 'media', ahora.fecha, ahora.importeCubierto!));
  }
  return salida;
};
