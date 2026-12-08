import { describe, expect, it } from 'vitest';
import type { CxPRow } from '@/lib/finance/cxp';
import type { ChecklistItem } from '@/lib/finance/checklist';
import type { OcurrenciaEvaluada } from '@/lib/finance/vencimientos/cierre';
import type { Vencimiento } from '@/lib/finance/vencimientos/tipos';
import type { Account } from '@/types/finance';
import type { Documento, Persona } from '@/lib/documentos/tipos';
import { construirAgenda, EntradaAgenda, porDia, proximoCumpleanos } from './agenda';
import { importacionPendiente } from './importaciones';

const NOW = new Date(2026, 11, 5, 10, 30); // sábado 5 dic 2026

const vacia = (x: Partial<EntradaAgenda> = {}): EntradaAgenda => ({
  now: NOW, dias: 14, pagos: [], cobros: [], vencimientos: [], ocurrencias: [], documentos: [], personas: [], tareas: [], ...x,
});
const pago = (id: string, y: number, m: number, d: number): CxPRow => ({ id, concepto: `Pago ${id}`, tipo: 'Suscripción', monto: 100, divisa: 'MXN', fechaEstimada: new Date(y, m - 1, d) });
const venc = (id: string, clase: Vencimiento['clase']): Vencimiento => ({
  id, activo_id: null, clase, tipo: 'otro', concepto: `Venc ${id}`, ancla: 'fija', fecha: '2026-01-01', cada_meses: 12, cada_km: null, ultimo_km: null,
  cita: null, importe: null, importe_de: null, divisa: 'MXN', categoria_ids: [], texto: null, sumar_texto: null, proveedor: null, pronto_pago: null, pronto_pago_de: null,
  avisos: [30], enlace: null, activa: true, archivado: false, created_at: '',
});
const ocu = (vencimientoId: string, fecha: string, estado: OcurrenciaEvaluada['estado'] = 'proximo'): OcurrenciaEvaluada => ({
  vencimientoId, ocurrencia: fecha, fecha, estado, candidatos: [], cubiertoPor: null, hechoEl: null, importe: 500, firme: true, importeCubierto: null,
} as OcurrenciaEvaluada);

describe('agenda', () => {
  it('incluye de hoy a 13 días después, ni antes ni más allá', () => {
    const a = construirAgenda(vacia({ pagos: [pago('ayer', 2026, 12, 4), pago('hoy', 2026, 12, 5), pago('ultimo', 2026, 12, 18), pago('fuera', 2026, 12, 19)] }));
    expect(a.map(e => e.id)).toEqual(['pago-hoy', 'pago-ultimo']);
  });

  it('cobros pendientes con lo que falta; no los cobrados ni cancelados', () => {
    const a = construirAgenda(vacia({ cobros: [
      { id: '1', concepto: 'Reembolso', monto_esperado: 1000, monto_cobrado: 400, divisa: 'MXN', fecha_esperada: '2026-12-10', estado: 'cobrado_parcial' },
      { id: '2', concepto: 'Ya', monto_esperado: 10, monto_cobrado: 10, divisa: 'MXN', fecha_esperada: '2026-12-10', estado: 'cobrado' },
      { id: '3', concepto: 'Sin fecha', monto_esperado: 10, monto_cobrado: 0, divisa: 'MXN', fecha_esperada: null, estado: 'pendiente' },
    ] }));
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ tipo: 'cobro', monto: 600, href: '/pendientes' });
  });

  it('de los vencimientos solo toma documento y cobro próximos: pagos y mantenimiento ya vienen en CxP', () => {
    const a = construirAgenda(vacia({
      vencimientos: [venc('doc', 'documento'), venc('pago', 'pago'), venc('cobro', 'cobro'), { ...venc('pausado', 'documento'), activa: false }],
      ocurrencias: [ocu('doc', '2026-12-08'), ocu('pago', '2026-12-08'), ocu('cobro', '2026-12-09'), ocu('pausado', '2026-12-08'), ocu('doc', '2026-12-07', 'vencido')],
    }));
    expect(a.map(e => e.id)).toEqual(['venc-doc-2026-12-08', 'venc-cobro-2026-12-09']);
  });

  it('documentos que vencen, cumpleaños con edad y tareas abiertas', () => {
    const personas: Persona[] = [{ id: 'p', nombre: 'Ana Pérez', parentesco: 'hija', nacimiento: '2015-12-12', tipo_sangre: null, orden: 0 }];
    const documentos = [{ id: 'd', persona_id: 'p', tipo: 'pasaporte', nombre: null, vence: '2026-12-15' } as Documento];
    const tareas = [
      { id: 't1', texto: 'Llamar al banco', fecha: '2026-12-06', completada: false, repetir: null } as ChecklistItem,
      { id: 't2', texto: 'Hecha', fecha: '2026-12-06', completada: true, repetir: null } as ChecklistItem,
    ];
    const a = construirAgenda(vacia({ personas, documentos, tareas }));
    expect(a.map(e => [e.fecha, e.tipo, e.titulo, e.detalle])).toEqual([
      ['2026-12-06', 'tarea', 'Llamar al banco', undefined],
      ['2026-12-12', 'cumpleanos', 'Cumpleaños de Ana', 'Cumple 11'],
      ['2026-12-15', 'documento', 'Vence Pasaporte', 'Ana Pérez'],
    ]);
  });

  it('el mismo día ordena cumpleaños antes que pagos y agrupa por día', () => {
    const personas: Persona[] = [{ id: 'p', nombre: 'Yo', parentesco: 'yo', nacimiento: '1980-12-07', tipo_sangre: null, orden: 0 }];
    const a = construirAgenda(vacia({ personas, pagos: [pago('x', 2026, 12, 7)] }));
    expect(a.map(e => e.tipo)).toEqual(['cumpleanos', 'pago']);
    expect(porDia(a)).toEqual([{ fecha: '2026-12-07', eventos: a }]);
  });

  it('cumpleaños del 29 de febrero y de fin de año', () => {
    expect(proximoCumpleanos('2000-02-29', new Date(2027, 0, 10)).fecha).toEqual(new Date(2027, 1, 28));
    expect(proximoCumpleanos('2000-02-29', new Date(2028, 0, 10)).fecha).toEqual(new Date(2028, 1, 29));
    expect(proximoCumpleanos('1990-01-02', NOW)).toEqual({ fecha: new Date(2027, 0, 2), edad: 37 });
    expect(proximoCumpleanos('1990-12-05', NOW).fecha).toEqual(new Date(2026, 11, 5));
  });
});

describe('importación pendiente', () => {
  const cuenta = (id: string, tipo: Account['tipo'], extra: Partial<Account> = {}) => ({ id, nombre: id, tipo, ...extra }) as Account;
  const mov = (cuentaId: string, y: number, m: number, d: number) => ({ cuentaId, fecha: new Date(y, m - 1, d) });

  it('falta la cuenta que se venía importando y no tiene nada de noviembre', () => {
    const r = importacionPendiente(
      [cuenta('Tarjeta', 'Tarjeta de Crédito'), cuenta('Banco', 'Banco'), cuenta('Nueva', 'Banco'), cuenta('Vieja', 'Banco'), cuenta('Fondo', 'Inversiones'), cuenta('Archivada', 'Banco', { archivada: true })],
      [
        mov('Tarjeta', 2026, 10, 28), mov('Tarjeta', 2026, 12, 2), // diciembre no cuenta: aún no se importa
        mov('Banco', 2026, 9, 15), mov('Banco', 2026, 11, 30),
        mov('Vieja', 2026, 6, 1), // sin movimientos en los 3 meses previos: ya no se usa
        mov('Fondo', 2026, 10, 1), mov('Archivada', 2026, 10, 1),
      ],
      NOW,
    );
    expect(r.mes).toEqual(new Date(2026, 10, 1));
    expect(r.cuentas).toEqual([{ id: 'Tarjeta', nombre: 'Tarjeta', ultimo: new Date(2026, 9, 28) }]);
  });

  it('en enero mira diciembre del año anterior', () => {
    const r = importacionPendiente([cuenta('B', 'Banco')], [mov('B', 2026, 11, 3)], new Date(2027, 0, 4));
    expect(r.mes).toEqual(new Date(2026, 11, 1));
    expect(r.cuentas.map(c => c.id)).toEqual(['B']);
  });
});
