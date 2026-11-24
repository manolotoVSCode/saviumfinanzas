import { describe, expect, it } from 'vitest';
import { parseFechaLocal } from '../fechas';
import { ocurrenciasFijas, proximaPorUltimaVez, ventana } from './ocurrencias';
import { LecturaKm } from './tipos';
import { venc } from './pruebas';

const hasta = (s: string) => parseFechaLocal(s);

describe('ocurrenciasFijas', () => {
  it('31 de enero mensual: recorta al fin de mes y no pierde el 31', () => {
    const o = ocurrenciasFijas(venc({ fecha: '2027-01-31', cada_meses: 1 }), hasta('2027-04-30'));
    expect(o.filter(f => f >= '2027-01-31' && f <= '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });
  it('29 de febrero anual vuelve al 29 en el siguiente bisiesto', () => {
    const o = ocurrenciasFijas(venc({ fecha: '2028-02-29', cada_meses: 12 }), hasta('2032-12-31'));
    expect(o.filter(f => f >= '2028-02-29' && f <= '2032-12-31')).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  });
  it('incluye las de 24 meses antes, para reconocer pagos viejos', () => {
    expect(ocurrenciasFijas(venc({ fecha: '2027-03-31', cada_meses: 12 }), hasta('2027-03-31'))).toEqual(['2025-03-31', '2026-03-31', '2027-03-31', '2028-03-31']);
  });
  it('única: una sola, aunque caiga después de `hasta`', () => {
    expect(ocurrenciasFijas(venc({ fecha: '2028-01-31', cada_meses: null }), hasta('2027-01-01'))).toEqual(['2028-01-31']);
  });
  it('siempre incluye la primera posterior a `hasta`', () => {
    expect(ocurrenciasFijas(venc({ fecha: '2026-03-31', cada_meses: 12 }), hasta('2026-11-24')).at(-1)).toBe('2027-03-31');
  });
});

describe('ventana', () => {
  it('anual: 60 días antes y 120 después', () => {
    expect(ventana(venc({ fecha: '2027-03-31', cada_meses: 12 }), '2027-03-31')).toEqual({ desde: '2027-01-30', hasta: '2027-07-29' });
  });
  it('mensual: la frontera va a la anterior', () => {
    const v = venc({ fecha: '2027-04-15', cada_meses: 1 });
    expect(ventana(v, '2027-04-15').hasta).toBe('2027-04-30');
    expect(ventana(v, '2027-05-15').desde).toBe('2027-05-01');
  });
  it('mensual de fin de mes: nunca se solapan', () => {
    const v = venc({ fecha: '2027-01-31', cada_meses: 1 });
    const o = ocurrenciasFijas(v, hasta('2028-06-30'));
    for (let i = 1; i < o.length; i++) expect(ventana(v, o[i]).desde > ventana(v, o[i - 1]).hasta!).toBe(true);
  });
  it('única: 60 antes y 120 después', () => {
    expect(ventana(venc({ fecha: '2027-03-31', cada_meses: null }), '2027-03-31')).toEqual({ desde: '2027-01-30', hasta: '2027-07-29' });
  });
  it('mantenimiento: sin límite posterior y como mucho 90 días antes', () => {
    const v = venc({ clase: 'mantenimiento', ancla: 'ultima_vez', fecha: '2026-01-01', cada_meses: 12 });
    expect(ventana(v, '2027-01-01', '2026-01-01')).toEqual({ desde: '2026-10-03', hasta: null });
  });
  it('mantenimiento corto: nunca antes de 30 días tras la última vez', () => {
    const v = venc({ clase: 'mantenimiento', ancla: 'ultima_vez', fecha: '2027-01-01', cada_meses: 1 });
    expect(ventana(v, '2027-02-01', '2027-01-01').desde).toBe('2027-01-31');
  });
  it('mantenimiento solo por km: 90 días antes', () => {
    const v = venc({ clase: 'mantenimiento', ancla: 'ultima_vez', fecha: '2026-01-01', cada_km: 5000 });
    expect(ventana(v, '2027-01-01', '2026-01-01').desde).toBe('2026-10-03');
  });
});

describe('proximaPorUltimaVez', () => {
  const lecturas: LecturaKm[] = [{ activo_id: 'a', fecha: '2027-01-01', km: 10_000, km_anual: 18_250 }];
  const v = (cada_meses: number | null, cada_km: number | null) => venc({ ancla: 'ultima_vez', activo_id: 'a', fecha: '2027-01-01', cada_meses, cada_km });

  it('gana el kilometraje si llega antes', () => {
    expect(proximaPorUltimaVez(v(12, 5_000), { fecha: '2027-01-01', km: 10_000 }, lecturas)).toBe('2027-04-11');
  });
  it('gana el tiempo si llega antes', () => {
    expect(proximaPorUltimaVez(v(1, 50_000), { fecha: '2027-01-01', km: 10_000 }, lecturas)).toBe('2027-02-01');
  });
  it('sin lecturas manda el tiempo', () => {
    expect(proximaPorUltimaVez(v(12, 5_000), { fecha: '2027-01-01', km: 10_000 }, [])).toBe('2028-01-01');
  });
  it('sin el km de la última vez se estima el de ese día', () => {
    expect(proximaPorUltimaVez(v(null, 5_000), { fecha: '2027-01-01', km: null }, lecturas)).toBe('2027-04-11');
  });
  it('sin tiempo ni lecturas no hay próxima', () => {
    expect(proximaPorUltimaVez(v(null, 5_000), { fecha: '2027-01-01', km: 10_000 }, [])).toBeNull();
  });
  it('ignora lecturas de otro activo', () => {
    expect(proximaPorUltimaVez(v(null, 5_000), { fecha: '2027-01-01', km: 10_000 }, [{ ...lecturas[0], activo_id: 'otro' }])).toBeNull();
  });
});
