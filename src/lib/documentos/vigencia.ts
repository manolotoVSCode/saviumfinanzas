import { Documento, TIPOS } from './tipos';

export type EstadoVigencia = 'vencido' | 'por_vencer' | 'vigente' | 'sin_fecha';

const DIA = 86_400_000;

/** Fecha local 'YYYY-MM-DD' a medianoche local. */
export const aFecha = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};

/** Días que faltan (negativo = ya venció). El día del vencimiento cuenta como 0: aún vale. */
export const diasParaVencer = (vence: string, hoy: Date) => {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((aFecha(vence).getTime() - h.getTime()) / DIA);
};

export function estadoVigencia(d: Pick<Documento, 'tipo' | 'vence'>, hoy: Date): EstadoVigencia {
  if (!d.vence) return 'sin_fecha';
  const dias = diasParaVencer(d.vence, hoy);
  if (dias < 0) return 'vencido';
  return dias <= TIPOS[d.tipo].avisoDias ? 'por_vencer' : 'vigente';
}

/** Lo que pide atención en «Hoy»: vencidos primero, luego por fecha. */
export function documentosPorAtender<T extends Pick<Documento, 'tipo' | 'vence'>>(docs: T[], hoy: Date): T[] {
  return docs
    .filter(d => {
      const e = estadoVigencia(d, hoy);
      return e === 'vencido' || e === 'por_vencer';
    })
    .sort((a, b) => a.vence!.localeCompare(b.vence!));
}

/** «vence en 3 meses», «venció hace 12 días», «vence hoy». */
export function textoVigencia(vence: string, hoy: Date): string {
  const dias = diasParaVencer(vence, hoy);
  if (dias === 0) return 'vence hoy';
  const n = Math.abs(dias);
  const cuanto = n < 45 ? `${n} día${n === 1 ? '' : 's'}` : n < 730 ? `${Math.round(n / 30.44)} meses` : `${Math.floor(n / 365.25)} años`;
  return dias > 0 ? `vence en ${cuanto}` : `venció hace ${cuanto}`;
}
