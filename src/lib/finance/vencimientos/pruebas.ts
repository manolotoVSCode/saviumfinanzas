import { Transaction } from '@/types/finance';
import { parseFechaLocal } from '../fechas';
import { Decision, Vencimiento } from './tipos';

/** Constructores para las pruebas: datos ficticios. */
export const venc = (over: Partial<Vencimiento> = {}): Vencimiento => ({
  id: 'v', activo_id: null, clase: 'pago', tipo: 'otro', concepto: 'Concepto', ancla: 'fija', fecha: '2027-03-31',
  cada_meses: null, cada_km: null, ultimo_km: null, cita: null, importe: null, importe_de: null, divisa: 'MXN',
  categoria_ids: [], texto: null, sumar_texto: null, proveedor: null, pronto_pago: null, pronto_pago_de: null, avisos: [60, 30, 15, 3],
  enlace: null, activa: true, archivado: false, created_at: '2026-01-01T00:00:00Z', ...over,
});

export const dec = (over: Partial<Decision> = {}): Decision => ({
  id: 'd', vencimiento_id: 'v', ocurrencia: '2027-03-31', tipo: 'hecho', fecha_real: null, transaccion_id: null, ...over,
});

export const mov = (id: string, fecha: string, gasto: number, over: Partial<Omit<Transaction, 'fecha'>> = {}): Transaction => ({
  id, cuentaId: 'c', fecha: parseFechaLocal(fecha), comentario: '', ingreso: 0, gasto, monto: (over.ingreso ?? 0) - gasto,
  subcategoriaId: 's1', divisa: 'MXN', ...over,
});
