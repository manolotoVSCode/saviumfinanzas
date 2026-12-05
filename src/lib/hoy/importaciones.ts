/**
 * «Te toca»: cuentas a las que les falta importar el estado de cuenta del mes anterior.
 * Los movimientos se importan al cerrar cada mes; una cuenta que se venía importando y aún no tiene
 * ningún movimiento del mes anterior probablemente espera su estado de cuenta.
 */
import type { Account, Transaction } from '@/types/finance';

/** Tipos de cuenta que llegan por estado de cuenta. Inversiones, inmuebles, hipoteca y efectivo se llevan aparte. */
const SE_IMPORTAN: Account['tipo'][] = ['Banco', 'Tarjeta de Crédito', 'Ahorros'];
/** Meses previos al anterior que cuentan para decidir que una cuenta «se viene importando». */
const MESES_HISTORIA = 3;

export interface CuentaPorImportar {
  id: string;
  nombre: string;
  /** Fecha del último movimiento importado. */
  ultimo: Date;
}

export interface ImportacionPendiente {
  /** Primer día del mes que falta importar. */
  mes: Date;
  cuentas: CuentaPorImportar[];
}

export function importacionPendiente(accounts: Account[], transactions: Pick<Transaction, 'cuentaId' | 'fecha'>[], now: Date): ImportacionPendiente {
  const mes = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const finMes = new Date(now.getFullYear(), now.getMonth(), 1);
  const inicioHistoria = new Date(now.getFullYear(), now.getMonth() - 1 - MESES_HISTORIA, 1);

  const ultimo = new Map<string, Date>();
  const conHistoria = new Set<string>();
  const conMes = new Set<string>();
  for (const t of transactions) {
    const f = t.fecha;
    if (f >= finMes) continue; // Lo del mes en curso no cuenta: aún no se importa.
    const u = ultimo.get(t.cuentaId);
    if (!u || f > u) ultimo.set(t.cuentaId, f);
    if (f >= mes) conMes.add(t.cuentaId);
    else if (f >= inicioHistoria) conHistoria.add(t.cuentaId);
  }

  const cuentas = accounts
    .filter(a => SE_IMPORTAN.includes(a.tipo) && !a.archivada && !a.vendida)
    .filter(a => conHistoria.has(a.id) && !conMes.has(a.id))
    .map(a => ({ id: a.id, nombre: a.nombre, ultimo: ultimo.get(a.id)! }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  return { mes, cuentas };
}
