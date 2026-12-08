import { describe, expect, it } from 'vitest';
import { cuentasPorActividad, ordenarPorUso } from './cuentasRecientes';

const tx = (cuentaId: string, fecha: string) => ({ cuentaId, fecha: new Date(fecha) });
const veces = (cuentaId: string, n: number) => Array.from({ length: n }, (_, i) => tx(cuentaId, `2026-0${(i % 9) + 1}-10`));

describe('ordenarPorUso (selector de cuenta al importar)', () => {
  const cuentas = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'sin-uso'].map(id => ({ id }));
  const movimientos = [...veces('g', 1), ...veces('f', 2), ...veces('e', 3), ...veces('d', 4), ...veces('c', 5), ...veces('b', 6), ...veces('a', 7)];

  it('pone arriba las cinco con más movimientos, de más a menos', () => {
    const r = ordenarPorUso(cuentas, movimientos);
    expect(r.masUsadas.map(c => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('el resto también va por uso y las cuentas sin movimientos al final', () => {
    const r = ordenarPorUso(cuentas, movimientos);
    expect(r.resto.map(c => c.id)).toEqual(['f', 'g', 'sin-uso']);
  });

  it('sin movimientos no hay atajos y la lista conserva su orden', () => {
    expect(ordenarPorUso(cuentas, [])).toEqual({ masUsadas: [], resto: cuentas });
  });
});

describe('cuentasPorActividad (arranque sin historial)', () => {
  const cuentas = [{ id: 'amex' }, { id: 'hsbc' }, { id: 'vieja' }, { id: 'sin-uso' }];

  it('ordena por número de movimientos y deja fuera las cuentas sin transacciones', () => {
    const r = cuentasPorActividad(cuentas, [
      tx('amex', '2026-01-10'), tx('amex', '2026-02-10'), tx('amex', '2026-03-10'),
      tx('hsbc', '2026-04-10'), tx('hsbc', '2026-05-10'),
      tx('vieja', '2024-01-10'),
    ]);
    expect(r).toEqual(['amex', 'hsbc', 'vieja']);
  });

  it('un apunte suelto de ayer no adelanta a la cuenta del banco', () => {
    // El caso real: Efectivo tenía 48 apuntes a mano y uno reciente; AMEX, 1.507.
    const r = cuentasPorActividad([{ id: 'efectivo' }, { id: 'amex' }], [
      tx('efectivo', '2026-09-20'),
      ...Array.from({ length: 5 }, (_, i) => tx('amex', `2026-0${i + 1}-10`)),
    ]);
    expect(r[0]).toBe('amex');
  });

  it('a igual número de movimientos gana la del más reciente', () => {
    const r = cuentasPorActividad(cuentas, [
      tx('hsbc', '2026-08-01'),
      tx('amex', '2026-08-31'),
    ]);
    expect(r.slice(0, 2)).toEqual(['amex', 'hsbc']);
  });

  it('se queda con cinco como mucho y aguanta fechas inválidas o sin cuenta', () => {
    const r = cuentasPorActividad(cuentas, [
      tx('amex', '2026-08-31'), tx('amex', '2026-08-01'), tx('amex', '2026-07-01'),
      tx('hsbc', '2026-08-30'), tx('hsbc', '2026-08-02'),
      tx('vieja', '2026-08-29'),
      { cuentaId: 'sin-uso', fecha: new Date('no es fecha') },
      { cuentaId: null, fecha: new Date('2026-08-31') },
    ]);
    expect(r).toEqual(['amex', 'hsbc', 'vieja']);
  });

  it('sin transacciones no sugiere nada', () => {
    expect(cuentasPorActividad(cuentas, [])).toEqual([]);
  });
});
