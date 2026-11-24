import { describe, expect, it } from 'vitest';
import { Transaction } from '@/types/finance';
import { parseFechaLocal } from '../fechas';
import { vencimientoAlerts } from './alertas';
import { evaluarVencimientos } from './cierre';
import { dec, mov, venc } from './pruebas';
import { Decision, Vencimiento } from './tipos';

const NOW = parseFechaLocal('2027-04-20'); // corte 2027-03-31
const alertas = (vs: Vencimiento[], ts: Transaction[] = [], decisiones: Decision[] = []) =>
  vencimientoAlerts({ vencimientos: vs, now: NOW, evaluacion: evaluarVencimientos({ vencimientos: vs, transacciones: ts, decisiones, lecturas: [], hasta: NOW, now: NOW }) });
const una = (over: Partial<Vencimiento>) => venc({ concepto: 'Predial', importe: 1000, categoria_ids: ['s1'], texto: 'predial', ...over });

describe('vencimientoAlerts', () => {
  it.each([
    ['2027-06-20', undefined], ['2027-06-19', '60'], ['2027-06-04', '60'], ['2027-05-20', '30'], ['2027-05-05', '15'], ['2027-04-23', '3'], ['2027-04-20', '3'],
  ])('vence el %s → aviso %s', (fecha, aviso) => {
    expect(alertas([una({ fecha })]).map(a => a.key)).toEqual(aviso ? [`venc:v:${fecha}:${aviso}`] : []);
  });
  it('a 3 días es alta; antes, media', () => {
    expect(alertas([una({ fecha: '2027-04-23' })])[0]).toMatchObject({ severity: 'alta', type: 'vencimiento', href: '/vencimientos', amount: 1000, currency: 'MXN', detail: 'Vence en 3 días · importe estimado' });
    expect(alertas([una({ fecha: '2027-04-24' })])[0]).toMatchObject({ severity: 'media', detail: 'Vence en 4 días · importe estimado' });
    expect(alertas([una({ fecha: '2027-04-20', importe_de: '2027-04-20' })])[0].detail).toBe('Vence hoy');
    expect(alertas([una({ fecha: '2027-04-21', importe: null })])[0]).toMatchObject({ detail: 'Vence en 1 día', amount: undefined });
  });
  it('avisos propios', () => {
    expect(alertas([una({ fecha: '2027-04-27', avisos: [7] })])[0].key).toBe('venc:v:2027-04-27:7');
    expect(alertas([una({ fecha: '2027-04-28', avisos: [7] })])).toEqual([]);
    expect(alertas([una({ fecha: '2027-04-21', avisos: [] })])).toEqual([]);
  });
  it('pasó y no se ha importado: sigue el último aviso', () => {
    expect(alertas([una({ fecha: '2027-04-19' })])[0]).toMatchObject({ key: 'venc:v:2027-04-19:3', severity: 'media', detail: 'Venció hace 1 día; sin ver el pago en lo importado' });
  });
  it('vencido', () => {
    expect(alertas([una({ fecha: '2027-03-31' })])[0]).toMatchObject({ key: 'venc:v:2027-03-31:vencido', severity: 'alta', detail: 'Venció hace 20 días' });
  });
  it('por confirmar', () => {
    const a = alertas([una({ fecha: '2027-03-31' })], [mov('t', '2027-03-20', 9000, { comentario: 'PREDIAL' })]);
    expect(a.map(x => [x.key, x.severity])).toEqual([['venc:v:2027-03-31:confirmar', 'media']]);
  });
  it('sin confirmar, cubierto, en pausa o archivado: nada', () => {
    expect(alertas([una({ fecha: '2026-06-30' })])).toEqual([]);
    expect(alertas([una({ fecha: '2027-04-21' })], [], [dec({ ocurrencia: '2027-04-21' })])).toEqual([]);
    expect(alertas([una({ fecha: '2027-04-21', activa: false })])).toEqual([]);
    expect(alertas([una({ fecha: '2027-04-21', archivado: true })])).toEqual([]);
  });
  it('un cobro solo avisa vencido', () => {
    expect(alertas([una({ clase: 'cobro', fecha: '2027-04-21' })])).toEqual([]);
    expect(alertas([una({ clase: 'cobro', fecha: '2027-04-19' })])).toEqual([]);
    expect(alertas([una({ clase: 'cobro', fecha: '2027-03-31' })])[0]).toMatchObject({ key: 'venc:v:2027-03-31:vencido', detail: 'No se ve el cobro de hace 20 días' });
  });
  it('mantenimiento y documento', () => {
    expect(alertas([una({ clase: 'mantenimiento', ancla: 'ultima_vez', fecha: '2026-04-25', cada_meses: 12, avisos: [30, 7] })])[0].detail).toBe('Toca en 5 días · importe estimado');
    expect(alertas([una({ clase: 'documento', fecha: '2027-04-10', importe: null })])[0]).toMatchObject({ key: 'venc:v:2027-04-10:vencido', detail: 'Venció hace 10 días' });
  });
});

describe('pronto pago', () => {
  const pp = (over: Partial<Vencimiento>) => una({ fecha: '2027-12-31', cada_meses: 12, pronto_pago: '2027-05-05', pronto_pago_de: '2027-12-31', ...over });
  it('avisa a 30, 15 y 3 días', () => {
    expect(alertas([pp({})])[0]).toMatchObject({ key: 'venc:v:2027-12-31:pronto:15', detail: 'Pronto pago: termina en 15 días', severity: 'media' });
    expect(alertas([pp({ pronto_pago: '2027-05-21' })])).toEqual([]);
    expect(alertas([pp({ pronto_pago: '2027-04-19' })])).toEqual([]);
    expect(alertas([pp({ pronto_pago: '2027-04-23' })])[0].severity).toBe('alta');
  });
  it('se traslada al siguiente periodo, por revisar', () => {
    const a = alertas([pp({ fecha: '2026-12-31', pronto_pago: '2026-05-05', pronto_pago_de: '2026-12-31' })], [mov('t', '2026-12-20', 1000, { comentario: 'PREDIAL' })]);
    expect(a.find(x => x.key === 'venc:v:2027-12-31:pronto:15')?.detail).toBe('Pronto pago: termina en 15 días (fecha por revisar)');
  });
  it('cubierto: nada', () => {
    expect(alertas([pp({})], [], [dec({ ocurrencia: '2027-12-31' })])).toEqual([]);
  });
});

describe('subida al renovar', () => {
  const s = (antes: number, ahora: number, over: Partial<Vencimiento> = {}) => alertas([una({ fecha: '2027-03-31', cada_meses: 12, ...over })],
    [mov('a', '2026-03-20', antes, { comentario: 'PREDIAL' }), mov('b', '2027-03-20', ahora, { comentario: 'PREDIAL' })]).filter(a => a.key.endsWith(':subida'));
  it('avisa si sube más de 1 %', () => {
    expect(s(1000, 1100)[0]).toMatchObject({ key: 'venc:v:2027-03-31:subida', severity: 'media', amount: 1100, detail: 'Subió de 1,000.00 a 1,100.00 MXN (+10.0%)' });
  });
  it('un 1 % justo, o una bajada, no', () => {
    expect(s(1000, 1010)).toEqual([]);
    expect(s(1000, 900)).toEqual([]);
  });
  it('los cobros y el mantenimiento no', () => {
    expect(s(1000, 1100, { clase: 'mantenimiento' })).toEqual([]);
  });
});
