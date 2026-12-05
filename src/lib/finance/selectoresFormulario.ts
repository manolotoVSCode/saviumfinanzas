import type { Account, Category, Transaction } from '@/types/finance';

const comparar = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

/** Cuentas de más a menos movimientos; a igual número, por nombre. */
export function ordenarCuentasPorUso(cuentas: Account[], movimientos: Pick<Transaction, 'cuentaId'>[]): Account[] {
  const usos = new Map<string, number>();
  for (const m of movimientos) usos.set(m.cuentaId, (usos.get(m.cuentaId) ?? 0) + 1);
  return [...cuentas].sort((a, b) => (usos.get(b.id) ?? 0) - (usos.get(a.id) ?? 0) || comparar(a.nombre, b.nombre));
}

/**
 * Subcategorías más usadas en los últimos `dias` días, como Movimientos.frecuentes de la app iOS:
 * más movimientos primero; a igual número, la usada más recientemente; después, por id.
 */
export function categoriasFrecuentes(
  movimientos: Pick<Transaction, 'subcategoriaId' | 'fecha'>[],
  idsPermitidos: Set<string>,
  hoy: Date,
  limite = 5,
  dias = 90,
): string[] {
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dias).getTime();
  const cuenta = new Map<string, { n: number; ultima: number }>();
  for (const m of movimientos) {
    if (!idsPermitidos.has(m.subcategoriaId)) continue;
    const t = m.fecha.getTime();
    if (t < desde || t > hoy.getTime()) continue;
    const actual = cuenta.get(m.subcategoriaId);
    cuenta.set(m.subcategoriaId, { n: (actual?.n ?? 0) + 1, ultima: Math.max(actual?.ultima ?? 0, t) });
  }
  return [...cuenta.entries()]
    .sort(([ia, a], [ib, b]) => b.n - a.n || b.ultima - a.ultima || (ia < ib ? -1 : ia > ib ? 1 : 0))
    .slice(0, limite)
    .map(([id]) => id);
}

export interface GrupoCategorias {
  categoria: string;
  subcategorias: Category[];
}

/** Agrupa por categoría, como el selector de la app iOS: grupos y subcategorías en orden alfabético. */
export function agruparCategorias(categorias: Category[]): GrupoCategorias[] {
  const grupos = new Map<string, Category[]>();
  for (const c of categorias) {
    const lista = grupos.get(c.categoria);
    if (lista) lista.push(c);
    else grupos.set(c.categoria, [c]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => comparar(a, b))
    .map(([categoria, subcategorias]) => ({
      categoria,
      subcategorias: subcategorias.sort((a, b) => comparar(a.subcategoria, b.subcategoria)),
    }));
}
