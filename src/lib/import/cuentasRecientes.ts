/** Cuántas cuentas salen como atajo arriba del selector al importar. */
export const ATAJOS = 5;

/**
 * Ids de las cuentas con MÁS movimientos, que son las que se alimentan de
 * estados de cuenta. Ordenar por fecha del último movimiento no sirve: una
 * cuenta de efectivo con cuatro apuntes a mano se cuela por delante del banco.
 * Empate a movimientos → gana la del movimiento más reciente. Las cuentas sin
 * movimientos no entran.
 */
export const cuentasPorActividad = <T extends { id: string }>(
  cuentas: T[],
  transactions: { cuentaId?: string | null; fecha: Date | string }[],
  max: number = ATAJOS,
): string[] => {
  const ultima = new Map<string, number>();
  const cuantas = new Map<string, number>();

  for (const t of transactions) {
    if (!t.cuentaId) continue;
    const ts = t.fecha instanceof Date ? t.fecha.getTime() : new Date(t.fecha).getTime();
    if (!Number.isFinite(ts)) continue;
    cuantas.set(t.cuentaId, (cuantas.get(t.cuentaId) ?? 0) + 1);
    const previa = ultima.get(t.cuentaId);
    if (previa === undefined || ts > previa) ultima.set(t.cuentaId, ts);
  }

  return cuentas
    .filter((c) => ultima.has(c.id))
    .sort((a, b) => ((cuantas.get(b.id) ?? 0) - (cuantas.get(a.id) ?? 0)) || (ultima.get(b.id)! - ultima.get(a.id)!))
    .slice(0, max)
    .map((c) => c.id);
};

/**
 * Todas las cuentas de más a menos uso: las `atajos` primeras van arriba y el
 * resto detrás, también por uso; las que no tienen movimientos, al final en su
 * orden original.
 */
export const ordenarPorUso = <T extends { id: string }>(
  cuentas: T[],
  transactions: { cuentaId?: string | null; fecha: Date | string }[],
  atajos: number = ATAJOS,
): { masUsadas: T[]; resto: T[] } => {
  const porUso = cuentasPorActividad(cuentas, transactions, cuentas.length);
  const porId = new Map(cuentas.map((c) => [c.id, c]));
  const ids = new Set(porUso);
  const ordenadas = [...porUso.map((id) => porId.get(id)!), ...cuentas.filter((c) => !ids.has(c.id))];
  const corte = Math.min(atajos, porUso.length);
  return { masUsadas: ordenadas.slice(0, corte), resto: ordenadas.slice(corte) };
};
