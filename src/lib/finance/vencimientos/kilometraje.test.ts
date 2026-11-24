import { describe, expect, it } from 'vitest';
import { fechaParaKm, kmEstimado } from './kilometraje';
import { LecturaKm } from './tipos';

const l = (fecha: string, km: number, km_anual: number | null = null): LecturaKm => ({ activo_id: 'a', fecha, km, km_anual });

describe('kmEstimado', () => {
  it('con una lectura usa los km al año', () => {
    expect(kmEstimado([l('2027-01-01', 10_000, 18_250)], '2027-01-11')).toBe(10_500);
  });
  it('con dos a 100 días usa el ritmo real', () => {
    expect(kmEstimado([l('2027-01-01', 10_000, 1_000), l('2027-04-11', 15_000)], '2027-04-21')).toBe(15_500);
  });
  it('con dos a 30 días sigue con los km al año', () => {
    expect(kmEstimado([l('2027-01-01', 10_000, 18_250), l('2027-01-31', 20_000)], '2027-02-10')).toBe(20_500);
  });
  it('no depende del orden de las lecturas', () => {
    expect(kmEstimado([l('2027-04-11', 15_000), l('2027-01-01', 10_000, 1_000)], '2027-04-21')).toBe(15_500);
  });
  it('un día anterior a la última lectura se interpola hacia atrás y nunca es negativo', () => {
    expect(kmEstimado([l('2027-01-01', 100, 18_250)], '2026-01-01')).toBe(0);
  });
  it('sin lecturas o sin ritmo no se sabe', () => {
    expect(kmEstimado([], '2027-01-01')).toBeNull();
    expect(kmEstimado([l('2027-01-01', 100)], '2027-02-01')).toBeNull();
  });
});

describe('fechaParaKm', () => {
  it('día en que se estima llegar', () => {
    expect(fechaParaKm([l('2027-01-01', 10_000, 18_250)], 15_000)).toBe('2027-04-11');
  });
  it('un coche parado no llega nunca', () => {
    expect(fechaParaKm([l('2027-01-01', 10_000, 18_250), l('2027-05-01', 10_000)], 15_000)).toBeNull();
  });
});
