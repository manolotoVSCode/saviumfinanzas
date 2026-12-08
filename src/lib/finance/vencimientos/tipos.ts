export type ClaseVencimiento = 'pago' | 'documento' | 'mantenimiento' | 'cobro';

/** Fila de vencimientos. Las fechas son 'YYYY-MM-DD' locales. */
export interface Vencimiento {
  id: string;
  /** null = personal, sin activo. */
  activo_id: string | null;
  clase: ClaseVencimiento;
  tipo: string;
  concepto: string;
  ancla: 'fija' | 'ultima_vez';
  /** Primer vencimiento, o última vez que se hizo si el ancla es 'ultima_vez'. */
  fecha: string;
  cada_meses: number | null;
  cada_km: number | null;
  ultimo_km: number | null;
  /** Sustituye a la primera ocurrencia sin cubrir. */
  cita: string | null;
  importe: number | null;
  /** Ocurrencia para la que `importe` es firme; null = estimado. */
  importe_de: string | null;
  divisa: string;
  categoria_ids: string[];
  texto: string | null;
  /**
   * Solo pagos de ancla fija: otros cargos que se suman al que cubre la ocurrencia (plazos, IVA aparte).
   * Alternativas separadas por comas; cada una, palabras que debe llevar el movimiento. null = no se suma nada.
   */
  sumar_texto: string | null;
  proveedor: string | null;
  pronto_pago: string | null;
  pronto_pago_de: string | null;
  avisos: number[];
  enlace: string | null;
  activa: boolean;
  archivado: boolean;
  created_at: string;
}

/** Fila de vencimiento_decisiones: lo que el usuario decidió sobre una ocurrencia. */
export interface Decision {
  id: string;
  vencimiento_id: string;
  ocurrencia: string;
  tipo: 'vinculado' | 'rechazado' | 'hecho';
  fecha_real: string | null;
  transaccion_id: string | null;
}

/** Fila de activo_kilometrajes. */
export interface LecturaKm {
  activo_id: string;
  fecha: string;
  km: number;
  km_anual: number | null;
}

/** Días y márgenes de la spec. */
export const REGLAS = {
  diasAntes: 60,
  diasDespues: 120,
  diasAntesMantenimiento: 90,
  diasTrasUltimaVez: 30,
  mesesHistorico: 24,
  diasVencido: 90,
  margenPago: 0.35,
  mantenimientoMin: 0.5,
  mantenimientoMax: 2,
  gemelosMax: 6,
  /** Un cargo hasta estos días antes o después de un «hecho» puede ser el mismo mantenimiento. */
  diasHechoAntes: 15,
  diasHechoDespues: 30,
  diasRitmo: 90,
  subida: 1.01,
} as const;
