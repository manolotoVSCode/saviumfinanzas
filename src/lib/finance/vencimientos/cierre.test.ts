import { describe, expect, it } from 'vitest';
import { Transaction } from '@/types/finance';
import fixture from '../../../../shared/fixtures/vencimientos.json';
import { parseFechaLocal } from '../fechas';
import { evaluarVencimientos, normalizarTexto } from './cierre';
import { dec, mov, venc } from './pruebas';
import { Decision, LecturaKm, Vencimiento } from './tipos';

const NOW = parseFechaLocal('2027-04-20'); // corte: 2027-03-31

const evaluar = (vencimientos: Vencimiento[], transacciones: Transaction[] = [], o: { decisiones?: Decision[]; lecturas?: LecturaKm[]; now?: Date; hasta?: Date } = {}) =>
  evaluarVencimientos({ vencimientos, transacciones, decisiones: o.decisiones ?? [], lecturas: o.lecturas ?? [], now: o.now ?? NOW, hasta: o.hasta ?? o.now ?? NOW });

/** Estado de una ocurrencia. */
const est = (r: ReturnType<typeof evaluar>, ocurrencia = '2027-03-31', id = 'v') =>
  r.ocurrencias.find(x => x.vencimientoId === id && x.ocurrencia === ocurrencia);

const seguro = (over: Partial<Vencimiento> = {}) => venc({ cada_meses: 12, importe: 1000, texto: 'seguro', categoria_ids: ['s1'], ...over });
const cargo = (id: string, fecha: string, gasto: number, comentario = 'SEGURO 2027', over = {}) => mov(id, fecha, gasto, { comentario, ...over });

describe('normalizarTexto', () => {
  it('minúsculas, sin acentos ni signos, con ñ', () => {
    expect(normalizarTexto('  Pólizá  ÑANDÚ-(2027) � X')).toBe('poliza ñandu 2027 x');
  });
  it('ñ descompuesta es la misma ñ', () => {
    expect(normalizarTexto('ñandu')).toBe(normalizarTexto('ñandu'));
  });
});

describe('cierre de pagos', () => {
  it('un candidato a 10 % cubre, y aparece la siguiente', () => {
    const r = evaluar([seguro()], [cargo('t', '2027-03-20', 1100)]);
    expect(est(r)).toMatchObject({ estado: 'cubierto', cubiertoPor: 't', importeCubierto: 1100 });
    expect(est(r, '2028-03-31')).toMatchObject({ estado: 'proximo', importe: 1100, firme: false });
    expect(r.reclamados.has('t')).toBe(true);
  });
  it.each([[1350, 'cubierto'], [650, 'cubierto'], [1360, 'por_confirmar'], [640, 'por_confirmar']])('importe %d → %s', (gasto, estado) => {
    expect(est(evaluar([seguro()], [cargo('t', '2027-03-20', gasto as number)]))?.estado).toBe(estado);
  });
  it('sin referencia pregunta', () => {
    expect(est(evaluar([seguro({ importe: null })], [cargo('t', '2027-03-20', 1000)]))).toMatchObject({ estado: 'por_confirmar', candidatos: ['t'] });
  });
  it('dos candidatos: pregunta con ambos', () => {
    expect(est(evaluar([seguro()], [cargo('t2', '2027-03-21', 1000), cargo('t1', '2027-03-20', 1000)]))).toMatchObject({ estado: 'por_confirmar', candidatos: ['t1', 't2'] });
  });
  it('sin subcategoría no hay candidatos', () => {
    expect(est(evaluar([seguro({ categoria_ids: [] })], [cargo('t', '2027-03-20', 1000)]))?.candidatos).toEqual([]);
  });
  it('fuera de la ventana no cubre', () => {
    expect(est(evaluar([seguro()], [cargo('t', '2027-01-29', 1000)]))?.estado).toBe('vencido');
    expect(est(evaluar([seguro()], [cargo('t', '2027-01-30', 1000)]))?.estado).toBe('cubierto');
  });
  it('cualquiera de sus subcategorías sirve', () => {
    const v = seguro({ categoria_ids: ['s1', 's2'] });
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000, 'SEGURO', { subcategoriaId: 's2' })]))?.estado).toBe('cubierto');
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000, 'SEGURO', { subcategoriaId: 's3' })]))?.estado).toBe('vencido');
  });
  it('otra divisa no es candidata', () => {
    expect(est(evaluar([seguro()], [cargo('t', '2027-03-20', 1000, 'SEGURO', { divisa: 'USD' })]))?.estado).toBe('vencido');
  });
  it('exige todas las palabras, enteras', () => {
    const v = seguro({ texto: 'seguro ñandú' });
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000, 'SEGURO ÑANDÚ 2027')]))?.estado).toBe('cubierto');
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000, 'SEGURO')]))?.estado).toBe('vencido');
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000, 'SEGUROS ÑANDÚ')]))?.estado).toBe('vencido');
  });
  it('un ingreso no cubre un pago, pero sí un cobro', () => {
    const ingreso = mov('t', '2027-03-20', 0, { ingreso: 1000, comentario: 'SEGURO' });
    expect(est(evaluar([seguro()], [ingreso]))?.estado).toBe('vencido');
    expect(est(evaluar([seguro({ clase: 'cobro' })], [ingreso]))?.estado).toBe('cubierto');
  });
});

describe('texto opcional', () => {
  const sinTexto = (over = {}) => seguro({ texto: null, ...over });
  it('cierra si la subcategoría es exclusiva', () => {
    expect(est(evaluar([sinTexto()], [cargo('t', '2027-03-20', 1000, 'LO QUE SEA')]))?.estado).toBe('cubierto');
  });
  it('pregunta si otro grupo vigila la misma subcategoría y divisa', () => {
    const otro = seguro({ id: 'w', texto: 'predial', fecha: '2027-09-30' });
    expect(est(evaluar([sinTexto(), otro], [cargo('t', '2027-03-20', 1000, 'LO QUE SEA')]))?.estado).toBe('por_confirmar');
  });
  it('un cobro o una divisa distinta no quitan la exclusividad', () => {
    const cobro = seguro({ id: 'w', clase: 'cobro', texto: 'renta' });
    const usd = seguro({ id: 'x', divisa: 'USD', texto: 'otro' });
    expect(est(evaluar([sinTexto(), cobro, usd], [cargo('t', '2027-03-20', 1000, 'LO QUE SEA')]))?.estado).toBe('cubierto');
  });
  it('un texto en blanco cuenta como sin texto', () => {
    expect(est(evaluar([seguro({ texto: ' - ' })], [cargo('t', '2027-03-20', 1000, 'LO QUE SEA')]))?.estado).toBe('cubierto');
  });
});

describe('gemelos', () => {
  const par = (a: number | null, b: number | null) => [seguro({ id: 'a', importe: a }), seguro({ id: 'b', importe: b })];
  const deQuien = (r: ReturnType<typeof evaluar>) => [est(r, '2027-03-31', 'a')?.cubiertoPor, est(r, '2027-03-31', 'b')?.cubiertoPor];

  it('un cargo para dos: preguntan los dos', () => {
    const r = evaluar(par(454, 472), [cargo('t', '2027-03-20', 460)]);
    expect([est(r, '2027-03-31', 'a')?.estado, est(r, '2027-03-31', 'b')?.estado]).toEqual(['por_confirmar', 'por_confirmar']);
  });
  it('dos cargos: el menor con el menor', () => {
    expect(deQuien(evaluar(par(454, 472), [cargo('t1', '2027-03-20', 480), cargo('t2', '2027-03-20', 460)]))).toEqual(['t2', 't1']);
  });
  it('importes muy distintos: cada uno con el suyo', () => {
    expect(deQuien(evaluar(par(3587, 5329), [cargo('t1', '2027-03-20', 5329), cargo('t2', '2027-03-21', 3587)]))).toEqual(['t2', 't1']);
  });
  it('empate total: pregunta', () => {
    expect(deQuien(evaluar(par(460, 460), [cargo('t1', '2027-03-20', 460), cargo('t2', '2027-03-20', 460)]))).toEqual([null, null]);
  });
  it('tres cargos para dos: pregunta', () => {
    expect(deQuien(evaluar(par(454, 472), ['t1', 't2', 't3'].map(id => cargo(id, '2027-03-20', 460))))).toEqual([null, null]);
  });
  it('tras confirmar uno, el otro se cierra solo', () => {
    const r = evaluar(par(460, 460), [cargo('t1', '2027-03-20', 460), cargo('t2', '2027-03-20', 460)],
      { decisiones: [dec({ vencimiento_id: 'a', tipo: 'vinculado', transaccion_id: 't1' })] });
    expect(deQuien(r)).toEqual(['t1', 't2']);
  });
});

describe('compartido entre grupos', () => {
  it('los dos preguntan', () => {
    const r = evaluar([seguro({ id: 'a' }), seguro({ id: 'b', texto: '2027' })], [cargo('t', '2027-03-20', 1000)]);
    expect([est(r, '2027-03-31', 'a')?.estado, est(r, '2027-03-31', 'b')?.estado]).toEqual(['por_confirmar', 'por_confirmar']);
  });
  it('uno archivado no compite, pero su movimiento sigue reclamado', () => {
    const r = evaluar([seguro({ id: 'a' }), seguro({ id: 'b', texto: '2027', archivado: true }), seguro({ id: 'c', texto: 'viejo', archivado: true })],
      [cargo('t', '2027-03-20', 1000), cargo('u', '2025-01-05', 70, 'VIEJO')]);
    expect(est(r, '2027-03-31', 'a')?.estado).toBe('cubierto');
    expect(r.ocurrencias.every(x => x.vencimientoId === 'a')).toBe(true);
    expect(r.reclamados.has('u')).toBe(true);
  });
});

describe('decisiones', () => {
  const t = cargo('t', '2027-03-20', 5000); // fuera de margen: solo una decisión lo cierra
  it('vinculado cubre', () => {
    expect(est(evaluar([seguro()], [t], { decisiones: [dec({ tipo: 'vinculado', transaccion_id: 't' })] }))).toMatchObject({ estado: 'cubierto', cubiertoPor: 't', importeCubierto: 5000 });
  });
  it('hecho cubre sin movimiento', () => {
    expect(est(evaluar([seguro()], [], { decisiones: [dec({ fecha_real: '2027-03-15' })] }))).toMatchObject({ estado: 'cubierto', cubiertoPor: null, hechoEl: '2027-03-15' });
  });
  it('un movimiento borrado no cubre', () => {
    expect(est(evaluar([seguro()], [], { decisiones: [dec({ tipo: 'vinculado', transaccion_id: 'x' })] }))?.estado).toBe('vencido');
  });
  it('rechazado reabre y deja de reclamarlo', () => {
    const r = evaluar([seguro()], [cargo('t', '2027-03-20', 1000)], { decisiones: [dec({ tipo: 'rechazado', transaccion_id: 't' })] });
    expect(est(r)?.estado).toBe('vencido');
    expect(r.reclamados.has('t')).toBe(false);
  });
  it('mensualidad tardía: vinculada a la anterior, libera la siguiente', () => {
    const v = seguro({ fecha: '2027-01-15', cada_meses: 1 });
    const tarde = cargo('t', '2027-03-02', 1000);
    const sin = evaluar([v], [tarde]);
    expect([est(sin, '2027-02-15')?.estado, est(sin, '2027-03-15')?.estado]).toEqual(['vencido', 'cubierto']);
    const con = evaluar([v], [tarde], { decisiones: [dec({ ocurrencia: '2027-02-15', tipo: 'vinculado', transaccion_id: 't' })] });
    expect([est(con, '2027-02-15')?.estado, est(con, '2027-03-15')?.estado]).toEqual(['cubierto', 'vencido']);
  });
});

describe('referencia', () => {
  it('la firme de la ocurrencia gana a la última cubierta, y esta a `importe`', () => {
    const base = [cargo('t0', '2026-03-20', 1200)];
    expect(est(evaluar([seguro()], base))).toMatchObject({ importe: 1200, firme: false });
    expect(est(evaluar([seguro({ importe: 2000, importe_de: '2027-03-31' })], []))).toMatchObject({ importe: 2000, firme: true });
    expect(est(evaluar([seguro({ importe: 900 })], []))).toMatchObject({ importe: 900, firme: false });
  });
  it('un histórico reconocido da la referencia y no se muestra como pendiente', () => {
    const r = evaluar([seguro()], [cargo('t0', '2026-03-20', 1200)]);
    expect(est(r, '2026-03-31')?.estado).toBe('cubierto');
    expect(est(r, '2025-03-31')).toBeUndefined();
  });
});

describe('estados', () => {
  it.each([
    ['2027-05-05', 'proximo'], ['2027-04-20', 'proximo'], ['2027-04-05', 'pendiente_importar'], ['2027-03-31', 'vencido'],
    ['2026-12-31', 'vencido'], ['2026-12-30', 'sin_confirmar'],
  ])('pago único del %s → %s', (fecha, estado) => {
    expect(est(evaluar([venc({ fecha, categoria_ids: ['s1'] })]), fecha)?.estado).toBe(estado);
  });
  it('documento vencido al día siguiente, sin esperar a importar', () => {
    expect(est(evaluar([venc({ clase: 'documento', fecha: '2027-04-19' })]), '2027-04-19')?.estado).toBe('vencido');
    expect(est(evaluar([venc({ clase: 'documento', fecha: '2027-04-20' })]), '2027-04-20')?.estado).toBe('proximo');
  });
  it('documento antiguo sigue vencido', () => {
    expect(est(evaluar([venc({ clase: 'documento', fecha: '2026-01-01' })]), '2026-01-01')?.estado).toBe('vencido');
  });
});

describe('mantenimiento', () => {
  const tarea = (over: Partial<Vencimiento> = {}) => venc({
    clase: 'mantenimiento', tipo: 'mantenimiento', ancla: 'ultima_vez', activo_id: 'coche', fecha: '2026-03-01', cada_meses: 12,
    importe: 4000, texto: 'taller', categoria_ids: ['s1'], created_at: '2026-03-01T00:00:00Z', ...over,
  });
  const taller = (id: string, fecha: string, gasto: number) => cargo(id, fecha, gasto, 'TALLER SA');
  const abierta = (r: ReturnType<typeof evaluar>, id = 'v') => r.ocurrencias.filter(x => x.vencimientoId === id && x.estado !== 'cubierto').at(-1);

  it.each([[2000, 'cubierto'], [8000, 'cubierto'], [1999, 'por_confirmar'], [8001, 'por_confirmar']])('cargo de %d → %s', (gasto, estado) => {
    const r = evaluar([tarea()], [taller('t', '2027-03-10', gasto as number)]);
    expect(r.ocurrencias.find(x => x.ocurrencia === '2027-03-01')?.estado).toBe(estado);
  });
  it('la siguiente cuenta desde que se hizo', () => {
    expect(abierta(evaluar([tarea()], [taller('t', '2027-03-10', 4000)]))?.ocurrencia).toBe('2028-03-10');
  });
  it('un segundo cargo posterior no reabre el primero', () => {
    const r = evaluar([tarea()], [taller('t', '2027-03-10', 4000), taller('u', '2027-04-15', 4000)]);
    expect(r.ocurrencias.find(x => x.ocurrencia === '2027-03-01')).toMatchObject({ estado: 'cubierto', cubiertoPor: 't' });
    expect(abierta(r)).toMatchObject({ ocurrencia: '2028-03-10', estado: 'proximo' });
  });
  it('uno dudoso bloquea a los siguientes hasta confirmar', () => {
    expect(abierta(evaluar([tarea()], [taller('t', '2027-03-10', 100), taller('u', '2027-03-15', 4000)]))).toMatchObject({ estado: 'por_confirmar', candidatos: ['t', 'u'] });
  });
  it('rechazar el dudoso deja cerrar con el siguiente', () => {
    const r = evaluar([tarea()], [taller('t', '2027-03-10', 100), taller('u', '2027-03-15', 4000)], { decisiones: [dec({ ocurrencia: '2027-03-01', tipo: 'rechazado', transaccion_id: 't' })] });
    expect(r.ocurrencias.find(x => x.cubiertoPor === 'u')).toBeDefined();
  });
  it('dos tareas del mismo activo: pregunta en las dos; vinculadas al mismo cargo, quedan cubiertas', () => {
    const tareas = [tarea({ id: 'a' }), tarea({ id: 'b', concepto: 'Frenos' })];
    const t = [taller('t', '2027-03-10', 4000)];
    const r = evaluar(tareas, t);
    expect([abierta(r, 'a')?.estado, abierta(r, 'b')?.estado]).toEqual(['por_confirmar', 'por_confirmar']);
    const c = evaluar(tareas, t, { decisiones: ['a', 'b'].map(id => dec({ id, vencimiento_id: id, ocurrencia: '2027-03-01', tipo: 'vinculado', transaccion_id: 't' })) });
    expect([abierta(c, 'a')?.ocurrencia, abierta(c, 'b')?.ocurrencia]).toEqual(['2028-03-10', '2028-03-10']);
  });
  it('taller común a dos activos: pregunta aunque solo una tarea esté pendiente', () => {
    const r = evaluar([tarea(), tarea({ id: 'm', activo_id: 'moto', fecha: '2027-04-01' })], [taller('t', '2027-03-10', 4000)]);
    expect(abierta(r)?.estado).toBe('por_confirmar');
  });
  it('un cargo anterior al alta no cierra', () => {
    expect(abierta(evaluar([tarea({ created_at: '2027-04-01T00:00:00Z' })], [taller('t', '2027-03-10', 4000)]))).toMatchObject({ ocurrencia: '2027-03-01', estado: 'vencido' });
  });
  it('vencido no caduca', () => {
    expect(abierta(evaluar([tarea({ fecha: '2025-10-01' })]))).toMatchObject({ ocurrencia: '2026-10-01', estado: 'vencido' });
  });
  it('sin subcategoría vence al día siguiente', () => {
    expect(abierta(evaluar([tarea({ categoria_ids: [], fecha: '2026-04-19' })]))?.estado).toBe('vencido');
  });
  it('hecho cuenta desde la fecha real, aunque la clave de la ocurrencia haya cambiado', () => {
    expect(abierta(evaluar([tarea()], [], { decisiones: [dec({ ocurrencia: '2027-02-20', fecha_real: '2027-04-01' })] }))?.ocurrencia).toBe('2028-04-01');
  });
  it('por km, con lecturas', () => {
    const v = tarea({ cada_meses: null, cada_km: 5000, ultimo_km: 10_000, fecha: '2027-01-01' });
    expect(abierta(evaluar([v], [], { lecturas: [{ activo_id: 'coche', fecha: '2027-01-01', km: 10_000, km_anual: 18_250 }] }))?.ocurrencia).toBe('2027-04-11');
  });
  it('por km y sin lecturas no hay ocurrencia', () => {
    expect(evaluar([tarea({ cada_meses: null, cada_km: 5000 })]).ocurrencias).toEqual([]);
  });
});

describe('cita', () => {
  it('cambia la fecha de la ocurrencia más cercana sin cubrir y no su clave', () => {
    expect(est(evaluar([seguro({ cita: '2027-05-10' })]))).toMatchObject({ ocurrencia: '2027-03-31', fecha: '2027-05-10', estado: 'proximo' });
  });
  it('cubierta la ocurrencia, la cita no pasa a la siguiente', () => {
    expect(est(evaluar([seguro({ cita: '2027-05-10' })], [cargo('t', '2027-03-20', 1000)]), '2028-03-31')?.fecha).toBe('2028-03-31');
  });
  it('en mantenimiento solo vale si es posterior a la última vez', () => {
    const base = { clase: 'mantenimiento' as const, ancla: 'ultima_vez' as const, fecha: '2026-06-01', cada_meses: 12 };
    expect(evaluar([venc({ ...base, cita: '2027-08-01' })]).ocurrencias[0].fecha).toBe('2027-08-01');
    expect(evaluar([venc({ ...base, cita: '2026-05-01' })]).ocurrencias[0].fecha).toBe('2027-06-01');
  });
});

describe('reclamados', () => {
  it('incluye los que coinciden por texto aunque no cubran nada', () => {
    expect(evaluar([seguro()], [cargo('t', '2026-10-20', 80)]).reclamados.has('t')).toBe(true);
  });
  it('sin texto no reclama lo que no es candidato', () => {
    expect(evaluar([seguro({ texto: null })], [cargo('t', '2026-10-20', 80)]).reclamados.has('t')).toBe(false);
  });
  it('un cobro no reclama gastos', () => {
    expect(evaluar([seguro({ clase: 'cobro' })], [cargo('t', '2027-03-20', 1000)]).reclamados.size).toBe(0);
  });
});

it('el orden de entrada no cambia el resultado', () => {
  const vs = [seguro({ id: 'a', importe: 454 }), seguro({ id: 'b', importe: 472 }), seguro({ id: 'c', texto: '2027', fecha: '2027-06-30' })];
  const ts = [cargo('t1', '2027-03-20', 480), cargo('t2', '2027-03-20', 460), cargo('t3', '2026-03-20', 455, 'SEGURO'), cargo('t4', '2026-03-20', 470, 'SEGURO')];
  const plano = (r: ReturnType<typeof evaluar>) => JSON.stringify([r.ocurrencias, [...r.reclamados].sort()]);
  expect(plano(evaluar([...vs].reverse(), [...ts].reverse()))).toBe(plano(evaluar(vs, ts)));
});

describe('ya pagado y luego importado (revisión 1 y 2)', () => {
  const par = () => [seguro({ id: 'a' }), seguro({ id: 'b' })];
  const hechoA = dec({ vencimiento_id: 'a', fecha_real: '2027-03-18' });
  it('el cargo de un «ya lo pagué» no cierra a su gemelo', () => {
    const r = evaluar(par(), [cargo('t', '2027-03-20', 1000)], { decisiones: [hechoA] });
    expect(est(r, '2027-03-31', 'b')).toMatchObject({ estado: 'por_confirmar', candidatos: ['t'] });
  });
  it('con los dos cargos y reparto único, se cierra el que faltaba', () => {
    const r = evaluar([seguro({ id: 'a', importe: 500 }), seguro({ id: 'b', importe: 600 })], [cargo('t', '2027-03-20', 500), cargo('u', '2027-03-20', 600)], { decisiones: [hechoA] });
    expect(est(r, '2027-03-31', 'b')).toMatchObject({ estado: 'cubierto', cubiertoPor: 'u' });
    expect(est(r, '2027-03-31', 'a')).toMatchObject({ estado: 'cubierto', hechoEl: '2027-03-18', cubiertoPor: null, importeCubierto: 500 });
  });
  it('ni cierra a otro grupo', () => {
    const r = evaluar([seguro({ id: 'a' }), seguro({ id: 'b', texto: '2027' })], [cargo('t', '2027-03-20', 1000)], { decisiones: [hechoA] });
    expect(est(r, '2027-03-31', 'b')?.estado).toBe('por_confirmar');
  });
  it('rechazarlo en el gemelo lo deja en el ya pagado, con su importe como referencia', () => {
    const r = evaluar(par(), [cargo('t', '2027-03-20', 1200)], { decisiones: [hechoA, dec({ id: 'x', vencimiento_id: 'b', tipo: 'rechazado', transaccion_id: 't' })] });
    expect(est(r, '2027-03-31', 'b')?.estado).toBe('vencido');
    expect(est(r, '2028-03-31', 'a')?.importe).toBe(1200);
  });
  it('un gemelo en pausa también compite; uno archivado no', () => {
    const t = [cargo('t', '2027-03-20', 1000)];
    expect(est(evaluar([seguro({ id: 'a', activa: false }), seguro({ id: 'b' })], t), '2027-03-31', 'b')?.estado).toBe('por_confirmar');
    expect(est(evaluar([seguro({ id: 'a', archivado: true }), seguro({ id: 'b' })], t), '2027-03-31', 'b')?.estado).toBe('cubierto');
  });
  it.each([['hecho', {}, [dec({ fecha_real: '2027-03-18' })]], ['en pausa', { activa: false }, []], ['archivado', { archivado: true }, []]])('sin texto y %s: reclama su pago', (_n, over, decisiones) => {
    expect(evaluar([seguro({ texto: null, ...over })], [cargo('t', '2027-03-20', 1000, 'LO QUE SEA')], { decisiones: decisiones as Decision[] }).reclamados.has('t')).toBe(true);
  });
  it('en mantenimiento, el cargo de una tarea hecha no cierra otra', () => {
    const tarea = (id: string) => venc({ id, clase: 'mantenimiento', ancla: 'ultima_vez', activo_id: 'coche', fecha: '2026-03-01', cada_meses: 12, importe: 4000, texto: 'taller', categoria_ids: ['s1'], created_at: '2026-03-01T00:00:00Z' });
    const r = evaluar([tarea('a'), tarea('b')], [cargo('t', '2027-03-12', 4000, 'TALLER')], { decisiones: [dec({ vencimiento_id: 'a', ocurrencia: '2027-03-01', fecha_real: '2027-03-10' })] });
    expect(r.ocurrencias.find(o => o.vencimientoId === 'b')).toMatchObject({ estado: 'por_confirmar', candidatos: ['t'] });
  });
});

describe('pronto pago (revisión 3)', () => {
  const predial = (over = {}) => seguro({ texto: 'predial', pronto_pago: '2027-01-31', pronto_pago_de: '2027-03-31', ...over });
  it('un pago antes del pronto pago cubre', () => {
    expect(est(evaluar([predial()], [cargo('t', '2027-01-15', 1000, 'PREDIAL')]))?.estado).toBe('cubierto');
  });
  it('también el de periodos siguientes, trasladado', () => {
    const v = predial({ fecha: '2026-03-31', pronto_pago: '2026-01-31', pronto_pago_de: '2026-03-31' });
    expect(est(evaluar([v], [cargo('t', '2027-01-15', 1000, 'PREDIAL')]))?.estado).toBe('cubierto');
  });
  it('sin invadir la ventana anterior', () => {
    expect(est(evaluar([predial({ pronto_pago: '2026-06-30' })], [cargo('t', '2026-07-20', 1000, 'PREDIAL')]))?.estado).toBe('vencido');
  });
  it('en un pago único', () => {
    expect(est(evaluar([predial({ cada_meses: null })], [cargo('t', '2027-01-15', 1000, 'PREDIAL')]))?.estado).toBe('cubierto');
  });
});

describe('editar después de decidir (revisión 4 y 8)', () => {
  it('cambiar unos días la fecha conserva lo vinculado', () => {
    const r = evaluar([seguro({ fecha: '2027-04-03' })], [cargo('t', '2027-03-20', 5000)], { decisiones: [dec({ tipo: 'vinculado', transaccion_id: 't' })] });
    expect(est(r, '2027-04-03')).toMatchObject({ estado: 'cubierto', cubiertoPor: 't', decisionId: 'd' });
  });
  it('una decisión lejana no cubre la nueva, pero queda en el historial para deshacerla', () => {
    const r = evaluar([seguro({ cada_meses: null, fecha: '2028-03-31', clase: 'documento' })], [], { decisiones: [dec({ fecha_real: '2027-03-30' })] });
    expect(est(r, '2028-03-31')?.estado).toBe('proximo');
    expect(est(r, '2027-03-31')).toMatchObject({ estado: 'cubierto', decisionId: 'd' });
  });
  it('si dos decisiones caen en la misma, manda la exacta', () => {
    const r = evaluar([seguro()], [cargo('t', '2027-03-20', 5000)], { decisiones: [dec({ id: 'lejos', ocurrencia: '2027-03-25' }), dec({ id: 'exacta', tipo: 'vinculado', transaccion_id: 't' })] });
    expect(est(r)).toMatchObject({ cubiertoPor: 't', decisionId: 'exacta' });
  });
  it('el importe firme de otro año no es referencia de los anteriores', () => {
    const v = seguro({ importe: 1800, importe_de: '2028-03-31' });
    const r = evaluar([v], [cargo('t0', '2026-03-20', 900), cargo('t', '2027-03-20', 1000)], { decisiones: [dec({ ocurrencia: '2026-03-31', tipo: 'vinculado', transaccion_id: 't0' })] });
    expect(est(r)).toMatchObject({ estado: 'cubierto', cubiertoPor: 't' });
    expect(est(r, '2028-03-31')).toMatchObject({ importe: 1800, firme: true });
    expect(est(evaluar([v], [cargo('t', '2027-03-20', 1000)]))?.estado).toBe('por_confirmar');
  });
});

describe('fixture compartido con la app iOS', () => {
  fixture.normalizacion.forEach(c => it(`normaliza «${c.texto}»`, () => expect(normalizarTexto(c.texto)).toBe(c.esperado)));
  fixture.casos.forEach((c, i) => it(`${i + 1}. ${c.nombre}`, () => {
    const r = evaluarVencimientos({
      vencimientos: c.vencimientos as Vencimiento[], decisiones: c.decisiones as Decision[], lecturas: c.lecturas, now: new Date(c.now), hasta: parseFechaLocal(c.hasta),
      transacciones: c.transacciones.map(t => mov(t.id, t.fecha, t.gasto, { ingreso: t.ingreso, comentario: t.comentario, subcategoriaId: t.subcategoriaId, divisa: t.divisa as Transaction['divisa'] })),
    });
    expect(r.ocurrencias).toEqual(c.esperado.ocurrencias);
    expect([...r.reclamados].sort()).toEqual(c.esperado.reclamados);
  }));
});

describe('pagos que suman cargos (plazos e IVA aparte)', () => {
  // Anualidad de tarjeta: 3 mensualidades, cada una con su IVA en otro cargo.
  const amex = (over: Partial<Vencimiento> = {}) => venc({
    fecha: '2026-12-06', cada_meses: 12, importe: 8555.17, texto: 'cuota anual 01', sumar_texto: 'cuota anual, iva aplicable', categoria_ids: ['s1'], ...over,
  });
  const c = (id: string, fecha: string, gasto: number, comentario: string, over = {}) => mov(id, fecha, gasto, { comentario, ...over });
  const historia = [
    c('a1', '2025-12-06', 7880.60, 'CUOTA ANUAL MENSUALIDAD 01 DE 03'), c('i1', '2025-12-06', 1260.90, 'IVA APLICABLE CUOTA ANUAL'),
    c('x', '2025-12-12', 0.01, 'SERVICIO DE FACTURACION POR REDENCION'),
    c('a2', '2026-01-06', 7880.60, 'CUOTA ANUAL MENSUALIDAD 02 DE 03'), c('i2', '2026-01-06', 1260.90, 'IVA APLICABLE'),
    c('a3', '2026-02-06', 7880.60, 'CUOTA ANUAL MENSUALIDAD 03 DE 03'), c('i3', '2026-02-06', 1260.90, 'IVA APLICABLE'),
    c('b1', '2026-12-06', 8555.17, 'CUOTA ANUAL MENSUALIDAD 01 DE 03'), c('j1', '2026-12-06', 1368.83, 'IVA APLICABLE'),
  ];
  const ahora = parseFechaLocal('2026-12-08');

  it('cubre con la primera mensualidad y suma las demás y su IVA', () => {
    const r = evaluar([amex()], historia, { now: ahora });
    expect(est(r, '2025-12-06')).toMatchObject({ estado: 'cubierto', cubiertoPor: 'a1' });
    expect(est(r, '2025-12-06')!.importeCubierto).toBeCloseTo(27424.5, 6);
    // La de este año va a medias: solo llegó la primera mensualidad con su IVA.
    expect(est(r, '2026-12-06')).toMatchObject({ estado: 'cubierto', cubiertoPor: 'b1' });
    expect(est(r, '2026-12-06')!.importeCubierto).toBeCloseTo(9924, 6);
    expect(est(r, '2026-12-06')!.importe).toBeCloseTo(27424.5, 6);
    // Lo esperado del año que viene sale del último total completo, no del que va a medias.
    expect(est(r, '2027-12-06')).toMatchObject({ estado: 'proximo' });
    expect(est(r, '2027-12-06')!.importe).toBeCloseTo(27424.5, 6);
    expect([...r.reclamados].sort()).toEqual(['a1', 'a2', 'a3', 'b1', 'i1', 'i2', 'i3', 'j1']);
  });

  it('sin «otros cargos» solo cuenta el que cubre', () => {
    const r = evaluar([amex({ sumar_texto: null })], historia, { now: ahora });
    expect(est(r, '2025-12-06')!.importeCubierto).toBeCloseTo(7880.60, 6);
    expect(r.reclamados.has('i1')).toBe(false);
  });

  it('no suma un cargo rechazado ni uno que ya cubre otro vencimiento', () => {
    const otro = venc({ id: 'w', fecha: '2026-01-06', cada_meses: 12, importe: 1260.90, texto: 'iva aplicable', categoria_ids: ['s1'] });
    const r = evaluar([amex(), otro], historia, { now: ahora, decisiones: [dec({ id: 'r', tipo: 'rechazado', ocurrencia: '2025-12-06', transaccion_id: 'i1' })] });
    // i1 rechazado; i2 e i3 son candidatos de «w»: solo se suman a2 y a3.
    expect(est(r, '2025-12-06')!.importeCubierto).toBeCloseTo(7880.60 * 3, 6);
  });
});
