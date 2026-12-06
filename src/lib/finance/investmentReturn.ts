import { Investment, InvestmentValuation } from '@/types/investments';
import type { ConvertCurrency, CurrencyCode } from './dashboardMetrics';
import { toCurrencyCode } from './currency';

export interface InvestmentReturn {
  /** Capital: monto_invertido (si no, la primera valuación) más aportes_cuenta. */
  invertido: number;
  /** Valor actual (valor_actual ya viene sobreescrito por useInvestments). */
  valor: number;
  /** valor − base, donde base es la primera valuación si hay más de una y no hay aportes por la cuenta, si no `invertido`. */
  delta: number;
  /** delta / base × 100; 0 si base es 0. */
  pct: number;
  /** Última valuación por fecha, si existe. */
  ultima?: InvestmentValuation;
}

/**
 * Misma fórmula que usaba Inversiones.tsx en línea: rendimiento de una inversión
 * a partir de sus valuaciones. No muta `valuations`.
 */
export const investmentReturn = (inv: Investment, valuations: InvestmentValuation[]): InvestmentReturn => {
  const valsInv = valuations
    .filter((v) => v.inversion_id === inv.id)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const primera = valsInv[0];
  const ultima = valsInv[valsInv.length - 1];
  const aportes = inv.aportes_cuenta ?? 0;
  const invertido = (inv.monto_invertido || (primera ? primera.valor : 0)) + aportes;
  const valor = inv.valor_actual || invertido || 0;
  const base = primera && valsInv.length > 1 && !aportes ? primera.valor : invertido;
  const delta = valor - base;
  const pct = base ? (delta / base) * 100 : 0;
  return { invertido, valor, delta, pct, ultima };
};

/**
 * Capital que entró por la cuenta vinculada además de monto_invertido: aportaciones − retiros
 * (capital_neto de saldos_cuentas) y, si la inversión no tiene monto_invertido, el saldo inicial.
 * Así meter o sacar dinero de la cuenta no cuenta como rendimiento. 0 sin cuenta vinculada.
 */
export const aportesCuenta = (
  montoInvertido: number,
  cuenta: { saldoInicial: number; capitalNeto: number } | undefined,
): number => (cuenta ? cuenta.capitalNeto + (montoInvertido ? 0 : cuenta.saldoInicial) : 0);

/** Valor actual: última valuación; si no hay, saldo de la cuenta vinculada; si no, valor_actual o monto_invertido. */
export const valorActualInversion = (
  inv: { id: string; valor_actual: number; monto_invertido: number },
  valuations: { inversion_id: string; fecha: string; valor: number }[],
  saldoCuenta: number | undefined,
): number => {
  const ultima = valuations
    .filter((v) => v.inversion_id === inv.id)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(-1)[0];
  return ultima?.valor ?? (saldoCuenta !== undefined ? saldoCuenta : inv.valor_actual || inv.monto_invertido || 0);
};

/** Invertido (monto_invertido + aportes_cuenta) y valor de las inversiones activas, convertidos a `currency`. */
export const totalesInversiones = (
  invs: { activa?: boolean; moneda: string; monto_invertido: number; valor_actual: number; aportes_cuenta?: number | null }[],
  convertCurrency: ConvertCurrency,
  currency: CurrencyCode,
): { invertido: number; valor: number } =>
  invs
    .filter((i) => i.activa !== false)
    .reduce(
      (acc, i) => {
        const de = toCurrencyCode(i.moneda, currency);
        const invertido = (i.monto_invertido || 0) + (i.aportes_cuenta ?? 0);
        acc.invertido += de === currency ? invertido : convertCurrency(invertido, de, currency);
        const valor = i.valor_actual || i.monto_invertido || 0;
        acc.valor += de === currency ? valor : convertCurrency(valor, de, currency);
        return acc;
      },
      { invertido: 0, valor: 0 },
    );

type MovimientoInversion = { fecha: Date; ingreso: number; gasto: number; divisa: string; categoria?: string; tipo?: string };

const esCobro = (t: MovimientoInversion) => t.tipo === 'Ingreso' && t.categoria === 'Inversiones';

const sumarConvertido = (txs: MovimientoInversion[], convertCurrency: ConvertCurrency, currency: CurrencyCode) =>
  txs.reduce((sum, t) => {
    const de = toCurrencyCode(t.divisa, currency);
    const neto = (t.ingreso || 0) - (t.gasto || 0);
    return sum + (de === currency ? neto : convertCurrency(neto, de, currency));
  }, 0);

/**
 * Rendimiento total de las inversiones, sin contar nada dos veces:
 * - `cambioValor`: valor − invertido de las activas. Los intereses que se quedan en la cuenta
 *   vinculada ya están aquí, porque suben su saldo.
 * - `cobradoFuera`: intereses y repartos (Inversiones, tipo Ingreso) apuntados desde el inicio en
 *   cuentas que no son la cuenta vinculada de una inversión activa, como los que se pagan al banco.
 */
export const rendimientoInversiones = (
  invs: { activa?: boolean; cuenta_id?: string | null; moneda: string; monto_invertido: number; valor_actual: number; aportes_cuenta?: number | null }[],
  txs: (MovimientoInversion & { cuentaId: string })[],
  convertCurrency: ConvertCurrency,
  currency: CurrencyCode,
): { invertido: number; valor: number; cambioValor: number; cobradoFuera: number; total: number } => {
  const { invertido, valor } = totalesInversiones(invs, convertCurrency, currency);
  const vinculadas = new Set(invs.filter((i) => i.activa !== false && i.cuenta_id).map((i) => i.cuenta_id));
  const cobradoFuera = sumarConvertido(txs.filter((t) => esCobro(t) && !vinculadas.has(t.cuentaId)), convertCurrency, currency);
  const cambioValor = valor - invertido;
  return { invertido, valor, cambioValor, cobradoFuera, total: cambioValor + cobradoFuera };
};

/**
 * Rendimientos cobrados en `anio`: movimientos de categoría «Inversiones» y tipo Ingreso
 * (intereses, repartos) en cualquier cuenta, netos y convertidos a `currency`.
 */
export const cobradoInversionesAnio = (
  txs: MovimientoInversion[],
  anio: number,
  convertCurrency: ConvertCurrency,
  currency: CurrencyCode,
): number => sumarConvertido(txs.filter((t) => esCobro(t) && t.fecha.getFullYear() === anio), convertCurrency, currency);
