import { describe, expect, it } from 'vitest';
import { Category, Transaction, TransactionType } from '@/types/finance';
import anuales from '../../../shared/fixtures/anuales.json';
import { anualesVigentes, groupAnnualPayments, normalizeAnnualConcept } from './annualPayments';
import { parseFechaLocal, toFechaISO } from './fechas';

// Contrato con la app iOS: ver shared/fixtures/README.md.
const categorias = anuales.categorias.map(c => ({ ...c, tipo: c.tipo as TransactionType }) as Category);
const aTx = (lista: typeof anuales.transacciones) => lista.map(t => ({
  id: t.id, cuentaId: 'a', fecha: parseFechaLocal(t.fecha), comentario: t.comentario, ingreso: 0, gasto: t.gasto, monto: -t.gasto,
  subcategoriaId: t.subcategoriaId, divisa: t.divisa,
}) as Transaction);
const transacciones = aTx(anuales.transacciones);
const grupos = groupAnnualPayments(categorias, transacciones);

describe('anuales detectados', () => {
  anuales.normalizacion.forEach(c => it(`normaliza «${c.texto}»`, () => expect(normalizeAnnualConcept(c.texto)).toBe(c.esperado)));

  it('grupos con divisa e id del último pago', () => {
    expect(grupos.map(g => ({ id: g.id, lastId: g.lastId, divisa: g.divisa, lastAmount: g.lastAmount, nextPayment: toFechaISO(g.nextPayment) }))).toEqual(anuales.gruposEsperados);
  });
  anuales.vigentes.forEach(c => it(`vigentes: ${c.nombre}`, () => {
    expect(anualesVigentes(grupos, { inactivos: new Set(c.inactivos), reclamados: new Set(c.reclamados), now: new Date(anuales.now) }).map(g => g.id)).toEqual(c.esperado);
  }));
  anuales.renombrados.forEach(c => it(`renombrados: ${c.nombre}`, () => {
    expect(anualesVigentes(groupAnnualPayments(categorias, aTx(c.transacciones)), { inactivos: new Set(), reclamados: new Set(), now: new Date(anuales.now) }).map(g => g.id)).toEqual(c.esperado);
  }));
});
