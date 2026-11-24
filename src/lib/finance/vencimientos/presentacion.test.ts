import { describe, expect, it } from 'vitest';
import { Category, Transaction } from '@/types/finance';
import { groupAnnualPayments } from '../annualPayments';
import { parseFechaLocal } from '../fechas';
import { evaluarVencimientos } from './cierre';
import { dec, mov, venc } from './pruebas';
import { cierresPorFijar, desdeDetectado, filasPorFecha, grupoDeVencimiento, insigniaVencimientos, totalAnual } from './presentacion';
import { Decision, Vencimiento } from './tipos';

const NOW = parseFechaLocal('2027-04-20'); // corte 2027-03-31
const cats = [{ id: 's1', categoria: 'Seguros', subcategoria: 'Coche', tipo: 'Gastos', frecuencia_seguimiento: 'anual' }] as Category[];
const datos = (vencimientos: Vencimiento[], transacciones: Transaction[] = [], decisiones: Decision[] = [], inactivos: string[] = []) => ({
  vencimientos, inactivos: new Set(inactivos), now: NOW, grupos: groupAnnualPayments(cats, transacciones),
  evaluacion: evaluarVencimientos({ vencimientos, transacciones, decisiones, lecturas: [], hasta: NOW, now: NOW }),
});
const pago = (over: Partial<Vencimiento> = {}) => venc({ importe: 1000, cada_meses: 12, categoria_ids: ['s1'], texto: 'seguro', ...over });
const claves = (d: ReturnType<typeof datos>) => filasPorFecha(d).map(f => [f.fecha, f.id, f.estado]);

describe('filasPorFecha', () => {
  it('vencimientos y detectados, por fecha', () => {
    const d = datos([pago({ id: 'a', fecha: '2027-06-01', texto: 'otro' })], [mov('t', '2026-05-10', 50, { comentario: 'ANUAL' })]);
    expect(claves(d)).toEqual([['2027-05-10', 's1-anual', 'proximo'], ['2027-06-01', 'a:2027-06-01', 'proximo']]);
  });
  it('un detectado reclamado no sale', () => {
    expect(claves(datos([pago({ id: 'a', fecha: '2027-05-10' })], [mov('t', '2026-05-10', 1000, { comentario: 'SEGURO' })]))).toEqual([['2027-05-10', 'a:2027-05-10', 'proximo']]);
  });
  it('lo atrasado sale además del siguiente', () => {
    expect(claves(datos([pago({ id: 'a', fecha: '2027-03-15', cada_meses: 1 })]))).toEqual([
      ['2027-03-15', 'a:2027-03-15', 'vencido'], ['2027-04-15', 'a:2027-04-15', 'pendiente_importar'], ['2027-05-15', 'a:2027-05-15', 'proximo']]);
  });
  it('sin confirmar no ocupa sitio', () => {
    expect(claves(datos([pago({ id: 'a', fecha: '2026-06-30' })]))).toEqual([['2027-06-30', 'a:2027-06-30', 'proximo']]);
  });
  it('único cubierto, en pausa e inactivo salen marcados; archivado no', () => {
    const d = datos([pago({ id: 'a', cada_meses: null }), pago({ id: 'b', activa: false, fecha: '2027-08-01' }), pago({ id: 'c', archivado: true })],
      [mov('t', '2026-05-10', 50, { comentario: 'ANUAL' })], [dec({ vencimiento_id: 'a' })], ['s1-anual']);
    expect(claves(d)).toEqual([['2027-03-31', 'a:2027-03-31', 'cubierto'], ['2027-05-10', 's1-anual', 'inactivo'], ['2027-08-01', 'b', 'inactivo']]);
  });
  it('un detectado se juzga con el corte, y el abandonado no sale', () => {
    const d = (fecha: string) => claves(datos([], [mov('t', fecha, 50, { comentario: 'ANUAL' })])).map(f => f[2]);
    expect(d('2026-04-10')).toEqual(['pendiente_importar']);
    expect(d('2026-03-20')).toEqual(['vencido']);
    expect(d('2026-02-01')).toEqual([]);
  });
  it('historial: pagos que lo cubrieron y marcas, lo último primero', () => {
    const d = datos([pago({ id: 'a', fecha: '2027-03-31' })], [mov('t', '2026-03-20', 900, { comentario: 'SEGURO' })], [dec({ id: 'dx', vencimiento_id: 'a', fecha_real: '2027-03-30' })]);
    const f = filasPorFecha(d)[0];
    expect(f.historial).toEqual([
      { ocurrencia: '2027-03-31', fecha: '2027-03-30', importe: null, movimientoId: null, decisionId: 'dx' },
      { ocurrencia: '2026-03-31', fecha: '2026-03-31', importe: 900, movimientoId: 't', decisionId: null },
    ]);
  });
});

describe('totalAnual', () => {
  const convertir = (n: number, de: string) => (de === 'USD' ? n * 20 : n);
  it('anualiza, convierte y separa el mantenimiento', () => {
    const d = datos([
      pago({ id: 'a', fecha: '2027-06-01', texto: 'x' }), pago({ id: 'b', fecha: '2027-05-01', cada_meses: 1, importe: 10, divisa: 'USD', texto: 'y' }),
      pago({ id: 'c', fecha: '2027-05-01', cada_meses: 2, importe: 5, texto: 'z' }), pago({ id: 'd', cada_meses: null, fecha: '2027-05-01', texto: 'w' }),
      pago({ id: 'e', activa: false }), pago({ id: 'f', clase: 'cobro' }), pago({ id: 'g', importe: null, texto: 'q' }),
      venc({ id: 'm', clase: 'mantenimiento', ancla: 'ultima_vez', cada_meses: 6, importe: 300, fecha: '2027-01-01' }),
    ], [mov('t', '2026-05-10', 50, { comentario: 'ANUAL' }), mov('u', '2026-06-10', 70, { comentario: 'FUERA' })], [], ['s1-fuera']);
    expect(totalAnual(d, convertir)).toEqual({ pagos: 1000 + 10 * 12 * 20 + 5 * 6 + 50, mantenimiento: 600 });
  });
});

it('insignia: vencidos y por confirmar', () => {
  const d = datos([pago({ id: 'a', fecha: '2027-03-31' }), pago({ id: 'b', fecha: '2027-04-10', texto: 'nada' }), pago({ id: 'c', fecha: '2027-04-01', texto: 'dudoso' })], [mov('t', '2027-04-02', 9999, { comentario: 'DUDOSO' })]);
  expect(insigniaVencimientos(d.evaluacion)).toBe(2);
});

describe('desdeDetectado', () => {
  const g = (comentario: string) => groupAnnualPayments(cats, [mov('t', '2026-05-10', 50, { comentario, divisa: 'USD' })])[0];
  it('copia fecha, importe, divisa y subcategoría, y deja solo las palabras estables', () => {
    expect(desdeDetectado(g('Póliza AUTO 2026 REF#123 12/03'))).toMatchObject({
      clase: 'pago', ancla: 'fija', fecha: '2027-05-10', cada_meses: 12, importe: 50, divisa: 'USD', categoria_ids: ['s1'], texto: 'poliza auto', concepto: 'Póliza AUTO 2026 REF#123 12/03',
    });
  });
  it('ignora lo que queda fuera del corte y lo que cambia de un año a otro', () => {
    expect(desdeDetectado(g('SEGURO AUTO GRUPO NACIONAL PROVINCIAL FOLIO EFGH')).texto).toBe('seguro auto grupo nacional');
    const dos = groupAnnualPayments(cats, [mov('t', '2025-05-10', 50, { comentario: 'SEGURO (AXA) 2025' }), mov('u', '2026-05-10', 50, { comentario: 'SEGURO AXA 2026' })]);
    expect(dos).toHaveLength(1);
    expect(desdeDetectado(dos[0]).texto).toBe('seguro axa');
  });
  it('sin palabras, sin texto', () => expect(desdeDetectado(g('12345')).texto).toBeNull());
  it('el vencimiento creado reclama el pago del que sale', () => {
    const t = mov('t', '2026-05-10', 50, { comentario: 'Póliza AUTO 2026 REF#123' });
    const v = venc({ ...desdeDetectado(groupAnnualPayments(cats, [t])[0]), id: 'n' });
    expect(evaluarVencimientos({ vencimientos: [v], transacciones: [t], decisiones: [], lecturas: [], hasta: NOW, now: NOW }).reclamados.has('t')).toBe(true);
  });
});

describe('grupoDeVencimiento', () => {
  const grupos = groupAnnualPayments(cats, [mov('t', '2026-05-10', 50, { comentario: 'Póliza AUTO 2026' }), mov('u', '2026-06-10', 50, { comentario: 'OTRO' })]);
  it('el anual detectado del que viene', () => {
    expect(grupoDeVencimiento(pago({ texto: 'poliza auto' }), grupos)).toBe('s1-póliza auto');
  });
  it('ninguno si no coincide, si hay varios o si es de otra subcategoría', () => {
    expect(grupoDeVencimiento(pago({ texto: 'moto' }), grupos)).toBeNull();
    expect(grupoDeVencimiento(pago({ texto: null }), grupos)).toBeNull();
    expect(grupoDeVencimiento(pago({ texto: 'poliza auto', categoria_ids: ['s9'] }), grupos)).toBeNull();
    expect(grupoDeVencimiento(pago({ texto: 'poliza auto', divisa: 'USD' }), grupos)).toBeNull();
  });
});

it('cierresPorFijar: lo que se cerró solo, para que editar no lo reabra', () => {
  const d = datos([pago({ id: 'a' })], [mov('t', '2026-03-20', 1000, { comentario: 'SEGURO' }), mov('u', '2027-03-20', 1000, { comentario: 'SEGURO' })], [dec({ id: 'x', vencimiento_id: 'a', ocurrencia: '2026-03-31', tipo: 'vinculado', transaccion_id: 't' })]);
  expect(cierresPorFijar('a', d.evaluacion)).toEqual([{ vencimiento_id: 'a', ocurrencia: '2027-03-31', tipo: 'vinculado', fecha_real: null, transaccion_id: 'u' }]);
});
