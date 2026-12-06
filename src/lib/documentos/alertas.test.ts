import { describe, expect, it } from 'vitest';
import { documentoAlerts, vencenPronto } from './alertas';
import { computeAlerts } from '@/lib/finance/alerts';

const HOY = new Date(2026, 11, 5);
const personas = [{ id: 'p1', nombre: 'Ana Pérez' }];
const doc = (id: string, tipo: 'pasaporte' | 'licencia' | 'curp' | 'ine', vence: string | null, nombre: string | null = null) =>
  ({ id, persona_id: 'p1', tipo, nombre, vence });

describe('documentoAlerts', () => {
  it('avisa de vencidos y de los que entran en su plazo de aviso, por fecha', () => {
    const alertas = documentoAlerts({
      personas,
      documentos: [
        doc('a', 'pasaporte', '2027-06-01'), // 178 días: dentro de los 270 del pasaporte
        doc('b', 'licencia', '2026-11-20'), // vencida
        doc('c', 'licencia', '2027-06-01'), // fuera de los 60 de la licencia
        doc('d', 'curp', null),
        doc('e', 'ine', '2026-12-20'), // 15 días
      ],
    }, HOY);
    expect(alertas.map(a => a.key)).toEqual([
      'documento:b:2026-11-20:vencido',
      'documento:e:2026-12-20:por_vencer',
      'documento:a:2027-06-01:por_vencer',
    ]);
    expect(alertas.map(a => a.severity)).toEqual(['alta', 'alta', 'media']);
    expect(alertas[0]).toMatchObject({ type: 'documento', title: 'Licencia de conducir de Ana', href: '/documentos' });
    expect(alertas[0].detail).toBe('Venció hace 15 días (20 nov 2026)');
    expect(alertas[1].detail).toBe('Vence en 15 días (20 dic 2026)');
  });

  it('usa el nombre propio del documento y aguanta una persona que no está', () => {
    const [a] = documentoAlerts({ personas: [], documentos: [doc('a', 'pasaporte', '2026-12-05', 'Pasaporte español')] }, HOY);
    expect(a.title).toBe('Pasaporte español');
    expect(a.detail).toBe('Vence hoy (5 dic 2026)');
  });

  it('computeAlerts solo los incluye si se le pasan', () => {
    const base = { categories: [], transactions: [], subscriptions: [], inactiveAnnualIds: new Set<string>(), now: HOY };
    expect(computeAlerts(base).some(a => a.type === 'documento')).toBe(false);
    const con = computeAlerts({ ...base, documentos: { personas, documentos: [doc('b', 'licencia', '2026-11-20')] } });
    expect(con.filter(a => a.type === 'documento')).toHaveLength(1);
  });
});

describe('vencenPronto', () => {
  const hoy = new Date(2026, 11, 6);
  it('incluye vencidos y los que vencen en los próximos 3 meses de calendario, ordenados', () => {
    const r = vencenPronto([
      { id: 'a', vence: '2027-03-07' },   // un día después del límite
      { id: 'b', vence: '2027-03-06' },   // justo en el límite
      { id: 'c', vence: '2026-11-01' },   // vencido
      { id: 'd', vence: null },
    ], hoy);
    expect(r.map(d => d.id)).toEqual(['c', 'b']);
  });
});
