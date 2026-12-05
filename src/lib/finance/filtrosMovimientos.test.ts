import { describe, it, expect } from 'vitest';
import { enPeriodo, etiquetaPeriodo } from './filtrosMovimientos';

const hoy = new Date(2026, 0, 15); // 15 de enero de 2026: el mes anterior cae en otro año
const d = (a: number, m: number, dia = 10) => new Date(a, m - 1, dia);

describe('enPeriodo', () => {
  it('este mes y mes anterior, cruzando el año', () => {
    expect(enPeriodo(d(2026, 1), 'este-mes', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 12), 'este-mes', hoy)).toBe(false);
    expect(enPeriodo(d(2025, 12, 31), 'mes-anterior', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 11), 'mes-anterior', hoy)).toBe(false);
  });

  it('últimos 3 meses: el actual y los dos anteriores', () => {
    expect(enPeriodo(d(2025, 11, 1), 'ultimos-3', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 10, 31), 'ultimos-3', hoy)).toBe(false);
  });

  it('este año, año anterior, todo y un mes concreto', () => {
    expect(enPeriodo(d(2026, 1), 'este-anio', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 6), 'anio-anterior', hoy)).toBe(true);
    expect(enPeriodo(d(2024, 6), 'anio-anterior', hoy)).toBe(false);
    expect(enPeriodo(d(2020, 1), 'all', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 11), '2025-11', hoy)).toBe(true);
    expect(enPeriodo(d(2025, 12), '2025-11', hoy)).toBe(false);
  });
});

describe('etiquetaPeriodo', () => {
  it('nombra atajos y meses', () => {
    expect(etiquetaPeriodo('mes-anterior')).toBe('Mes anterior');
    expect(etiquetaPeriodo('2025-11')).toBe('Noviembre 2025');
  });
});
