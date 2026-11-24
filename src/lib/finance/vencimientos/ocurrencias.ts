import { parseFechaLocal, sumarMeses, toFechaISO } from '../fechas';
import { fechaParaKm, kmEstimado } from './kilometraje';
import { LecturaKm, REGLAS, Vencimiento } from './tipos';

const diaUTC = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

/** Días de calendario de `a` a `b`. */
export const diasEntre = (a: string, b: string): number => diaUTC(b) - diaUTC(a);

export const sumarDias = (iso: string, dias: number): string =>
  new Date((diaUTC(iso) + dias) * 86_400_000).toISOString().slice(0, 10); // UTC puro: no cruza zonas horarias

const sumarMesesISO = (iso: string, meses: number) => toFechaISO(sumarMeses(parseFechaLocal(iso), meses));
const mayor = (a: string, b: string) => (a > b ? a : b);

/**
 * Ocurrencias de ancla fija, contadas siempre desde `fecha` (31-ene → 28-feb → 31-mar). Empiezan 24 meses
 * antes, para reconocer pagos viejos, y llegan hasta la primera posterior a `hasta`.
 */
export const ocurrenciasFijas = (v: Pick<Vencimiento, 'fecha' | 'cada_meses'>, hasta: Date): string[] => {
  if (!v.cada_meses) return [v.fecha];
  const limite = toFechaISO(hasta);
  const salida: string[] = [];
  for (let i = -Math.floor(REGLAS.mesesHistorico / v.cada_meses); ; i++) {
    const f = sumarMesesISO(v.fecha, v.cada_meses * i);
    salida.push(f);
    if (f > limite && i >= 0) return salida;
  }
};

const semiperiodo = (desde: string, hasta: string) => Math.floor(diasEntre(desde, hasta) / 2);

const finVentana = (v: Pick<Vencimiento, 'fecha' | 'cada_meses'>, i: number) => {
  const o = sumarMesesISO(v.fecha, v.cada_meses! * i);
  return sumarDias(o, Math.min(REGLAS.diasDespues, semiperiodo(o, sumarMesesISO(v.fecha, v.cada_meses! * (i + 1)))));
};

/** Fecha de pronto pago de una ocurrencia; la de periodos siguientes se traslada y queda por revisar. */
export const prontoPago = (
  v: Pick<Vencimiento, 'pronto_pago' | 'pronto_pago_de' | 'cada_meses'>, ocurrencia: string,
): { fecha: string; porRevisar: boolean } | null => {
  if (!v.pronto_pago || !v.pronto_pago_de) return null;
  if (v.pronto_pago_de === ocurrencia) return { fecha: v.pronto_pago, porRevisar: false };
  if (!v.cada_meses || ocurrencia < v.pronto_pago_de) return null;
  const meses = (Number(ocurrencia.slice(0, 4)) - Number(v.pronto_pago_de.slice(0, 4))) * 12 + Number(ocurrencia.slice(5, 7)) - Number(v.pronto_pago_de.slice(5, 7));
  return { fecha: sumarMesesISO(v.pronto_pago, meses), porRevisar: true };
};

/**
 * Días en que un movimiento puede cubrir la ocurrencia, ambos incluidos. Las de ocurrencias seguidas no se
 * solapan: lo que chocaría es de la anterior. Con pronto pago se abre antes de su fecha. `ultima` es obligatoria en
 * mantenimiento.
 */
export const ventana = (
  v: Pick<Vencimiento, 'fecha' | 'cada_meses' | 'ancla' | 'pronto_pago' | 'pronto_pago_de'>, ocurrencia: string, ultima?: string,
): { desde: string; hasta: string | null } => {
  if (v.ancla === 'ultima_vez') {
    const base = ultima ?? v.fecha;
    const antes = v.cada_meses ? Math.min(REGLAS.diasAntesMantenimiento, semiperiodo(base, sumarMesesISO(base, v.cada_meses))) : REGLAS.diasAntesMantenimiento;
    return { desde: mayor(sumarDias(ocurrencia, -antes), sumarDias(base, REGLAS.diasTrasUltimaVez)), hasta: null };
  }
  const pronto = prontoPago(v, ocurrencia)?.fecha;
  const abrir = (desde: string) => (pronto && sumarDias(pronto, -REGLAS.diasAntes) < desde ? sumarDias(pronto, -REGLAS.diasAntes) : desde);
  if (!v.cada_meses) return { desde: abrir(sumarDias(ocurrencia, -REGLAS.diasAntes)), hasta: sumarDias(ocurrencia, REGLAS.diasDespues) };
  const meses = (Number(ocurrencia.slice(0, 4)) - Number(v.fecha.slice(0, 4))) * 12 + Number(ocurrencia.slice(5, 7)) - Number(v.fecha.slice(5, 7));
  const i = Math.round(meses / v.cada_meses);
  const semi = semiperiodo(ocurrencia, sumarMesesISO(v.fecha, v.cada_meses * (i + 1)));
  return {
    desde: mayor(abrir(sumarDias(ocurrencia, -Math.min(REGLAS.diasAntes, semi))), sumarDias(finVentana(v, i - 1), 1)),
    hasta: finVentana(v, i),
  };
};

/** Próxima vez que toca: por tiempo o por kilómetros estimados, lo que llegue antes. */
export const proximaPorUltimaVez = (
  v: Pick<Vencimiento, 'activo_id' | 'cada_meses' | 'cada_km'>, ultima: { fecha: string; km: number | null }, lecturas: LecturaKm[],
): string | null => {
  const porTiempo = v.cada_meses ? sumarMesesISO(ultima.fecha, v.cada_meses) : null;
  let porKm: string | null = null;
  if (v.cada_km) {
    const propias = lecturas.filter(l => l.activo_id === v.activo_id);
    const base = ultima.km ?? kmEstimado(propias, ultima.fecha);
    if (base !== null) porKm = fechaParaKm(propias, base + v.cada_km);
  }
  if (porTiempo && porKm) return porTiempo < porKm ? porTiempo : porKm;
  return porTiempo ?? porKm;
};
