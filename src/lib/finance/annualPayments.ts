import { Category, Transaction } from '@/types/finance';
import { finMesAnterior } from './fechas';

export interface AnnualPaymentGroup {
  /** `${categoryId}-${conceptoNormalizado}` — estable entre sesiones (se usa en localStorage). */
  id: string;
  categoryId: string;
  categoryName: string;
  subcategoryName: string;
  /** Comentario del último pago, para mostrar. */
  concept: string;
  lastAmount: number;
  lastDate: Date;
  /** Id y divisa del último pago. */
  lastId: string;
  divisa: string;
  /** Un año después del último pago. */
  nextPayment: Date;
  history: Array<{ date: Date; amount: number; comment: string }>;
  totalPaid: number;
}

/**
 * Normaliza el comentario para agrupar pagos del mismo concepto en distintos años. Es un contrato con la app iOS
 * y con los ids guardados en anuales_inactivos: no cambiar sin migrar (fixture shared/fixtures/anuales.json).
 */
export const normalizeAnnualConcept = (comment: string): string =>
  comment
    .toLowerCase()
    .replace(/\d{4}/g, '') // Remove years
    .replace(/\d{1,2}\/\d{1,2}/g, '') // Remove dates
    .replace(/[^\w\sáéíóúñ]/g, '') // Remove special chars
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 30); // Take first 30 chars for grouping

export const isAnnualCategory = (c: Category): boolean =>
  c.tipo === 'Gastos' && c.frecuencia_seguimiento === 'anual';

/**
 * Agrupa los gastos de las categorías con seguimiento anual por concepto y
 * predice el siguiente pago sumando un año al último. Ordenado por próximo pago.
 */
export const groupAnnualPayments = (categories: Category[], transactions: Transaction[]): AnnualPaymentGroup[] => {
  const groups: AnnualPaymentGroup[] = [];

  categories.filter(isAnnualCategory).forEach(category => {
    const categoryTransactions = transactions
      .filter(t => t.subcategoriaId === category.id && t.gasto > 0)
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

    if (categoryTransactions.length === 0) return;

    const byConcept = new Map<string, typeof categoryTransactions>();
    categoryTransactions.forEach(t => {
      const key = normalizeAnnualConcept(t.comentario);
      if (!byConcept.has(key)) byConcept.set(key, []);
      byConcept.get(key)!.push(t);
    });

    byConcept.forEach((group, key) => {
      const last = group[0];
      const lastDate = new Date(last.fecha);
      const nextPayment = new Date(lastDate);
      nextPayment.setFullYear(nextPayment.getFullYear() + 1);

      groups.push({
        id: `${category.id}-${key}`,
        categoryId: category.id,
        categoryName: category.categoria,
        subcategoryName: category.subcategoria,
        concept: last.comentario,
        lastAmount: last.gasto,
        lastDate,
        lastId: last.id,
        divisa: last.divisa,
        nextPayment,
        history: group.map(t => ({ date: new Date(t.fecha), amount: t.gasto, comment: t.comentario })),
        totalPaid: group.reduce((sum, t) => sum + t.gasto, 0),
      });
    });
  });

  return groups.sort((a, b) => a.nextPayment.getTime() - b.nextPayment.getTime());
};

/** Un anual sin pagar deja de contar si venció más de estos días antes del corte de importación. */
export const DIAS_ANUAL_VENCIDO = 30;

/**
 * Grupos que continúan con otro texto: un pago nuevo (sin historia), de la misma subcategoría y divisa, importe
 * parecido y cerca de la fecha que tocaba. Si encaja con varios, no se sabe y siguen todos.
 */
const renombrados = (grupos: AnnualPaymentGroup[]): Set<string> => {
  const salida = new Set<string>();
  for (const n of grupos.filter(g => g.history.length === 1)) {
    const viejos = grupos.filter(g => g.id !== n.id && g.categoryId === n.categoryId && g.divisa === n.divisa && g.lastDate < n.lastDate &&
      Math.abs(n.lastAmount / g.lastAmount - 1) <= 0.35 && Math.abs(n.lastDate.getTime() - g.nextPayment.getTime()) <= 60 * 86_400_000);
    if (viejos.length === 1) salida.add(viejos[0].id);
  }
  return salida;
};

/** Los que siguen contando: ni desactivados, ni cubiertos por un vencimiento, ni abandonados (p. ej. porque cambió su texto). */
export const anualesVigentes = (
  grupos: AnnualPaymentGroup[], { inactivos, reclamados, now }: { inactivos: Set<string>; reclamados: Set<string>; now: Date },
): AnnualPaymentGroup[] => {
  const corte = finMesAnterior(now);
  const minimo = new Date(corte.getFullYear(), corte.getMonth(), corte.getDate() - DIAS_ANUAL_VENCIDO);
  const otros = renombrados(grupos.filter(g => !reclamados.has(g.lastId)));
  return grupos.filter(g => !inactivos.has(g.id) && !otros.has(g.id) && !reclamados.has(g.lastId) && g.nextPayment >= minimo);
};

/** Ids de pagos anuales marcados inactivos (localStorage, por dispositivo; lo escribe AnnualPaymentsTracker). */
export const readInactiveAnnualIds = (): Set<string> => {
  try {
    const saved = localStorage.getItem('inactive_annual_payments');
    return new Set(saved ? (JSON.parse(saved) as string[]) : []);
  } catch {
    return new Set();
  }
};
