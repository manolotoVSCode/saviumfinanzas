/** Documentos personales y de la familia. Fechas 'YYYY-MM-DD'. */

export type Parentesco = 'yo' | 'pareja' | 'hijo' | 'hija' | 'otro';

export interface Persona {
  id: string;
  nombre: string;
  parentesco: Parentesco;
  nacimiento: string | null;
  tipo_sangre: TipoSangre | null;
  orden: number;
}

export const TIPOS_SANGRE = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as const;
export type TipoSangre = (typeof TIPOS_SANGRE)[number];

export interface DatoExtra {
  etiqueta: string;
  valor: string;
}

export interface Documento {
  id: string;
  persona_id: string;
  tipo: TipoDocumento;
  nombre: string | null;
  numero: string | null;
  pais: string | null;
  emitido: string | null;
  vence: string | null;
  datos: DatoExtra[];
  notas: string | null;
  /** Rutas en el bucket `documentos`, en orden. */
  archivos: string[];
  fijado: boolean;
  created_at: string;
}

export type DocumentoNuevo = Omit<Documento, 'id' | 'created_at'>;

/** Proporción con la que se encuadra la foto: ancho / alto en milímetros. */
export type Formato = 'tarjeta' | 'pasaporte' | 'carta' | 'libre';

export const FORMATOS: Record<Exclude<Formato, 'libre'>, { titulo: string; ancho: number; alto: number }> = {
  // ISO/IEC 7810 ID-1 (INE, licencia, tarjetas) e ID-3 (página de datos del pasaporte).
  tarjeta: { titulo: 'Tarjeta', ancho: 85.6, alto: 53.98 },
  pasaporte: { titulo: 'Pasaporte', ancho: 125, alto: 88 },
  carta: { titulo: 'Hoja carta', ancho: 215.9, alto: 279.4 },
};

export type TipoDocumento =
  | 'pasaporte' | 'visa' | 'esta' | 'eta' | 'global_entry' | 'ine' | 'licencia' | 'curp' | 'rfc' | 'nss'
  | 'dni' | 'nie' | 'nuss' | 'tarjeta_sanitaria' | 'cuenta_bancaria'
  | 'acta_nacimiento' | 'residencia' | 'seguro_medico' | 'cartilla_vacunacion' | 'cedula_profesional'
  | 'viajero_frecuente' | 'otro';

interface InfoTipo {
  titulo: string;
  /** Cómo se llama el número principal en ese documento. */
  numero: string;
  formato: Formato;
  /** Datos extra que suele pedir quien lo solicita; se proponen vacíos al dar de alta. */
  datos: string[];
  /** Días antes de vencer en que empieza a avisar. Pasaportes y visas: muchos países piden 6 meses de vigencia. */
  avisoDias: number;
  /** Solo número: normalmente no hay nada que fotografiar (trámites en línea, claves). La foto queda opcional. */
  sinArchivo?: boolean;
  /** Al subir un PDF se propone guardarlo completo (actas, títulos: valen con todas sus hojas, sellos y firmas). */
  pdfCompleto?: boolean;
  /** Pista para el campo «Nombre» del editor. */
  pistaNombre?: string;
}

export const TIPOS: Record<TipoDocumento, InfoTipo> = {
  pasaporte: { titulo: 'Pasaporte', numero: 'Número de pasaporte', formato: 'pasaporte', datos: [], avisoDias: 270 },
  visa: { titulo: 'Visa', numero: 'Número de visa', formato: 'pasaporte', datos: ['Tipo (p. ej. B1/B2)', 'Número de control'], avisoDias: 180 },
  esta: { titulo: 'ESTA (Estados Unidos)', numero: 'Número de solicitud', formato: 'carta', datos: [], avisoDias: 90, sinArchivo: true },
  eta: { titulo: 'eTA (Canadá)', numero: 'Número de solicitud', formato: 'carta', datos: [], avisoDias: 90, sinArchivo: true },
  global_entry: { titulo: 'Global Entry / TSA PreCheck', numero: 'Known Traveler Number (KTN)', formato: 'tarjeta', datos: [], avisoDias: 180 },
  ine: { titulo: 'INE', numero: 'Clave de elector', formato: 'tarjeta', datos: ['CIC', 'OCR'], avisoDias: 120 },
  licencia: { titulo: 'Licencia de conducir', numero: 'Número de licencia', formato: 'tarjeta', datos: [], avisoDias: 60 },
  curp: { titulo: 'CURP', numero: 'CURP', formato: 'carta', datos: [], avisoDias: 0, sinArchivo: true },
  rfc: { titulo: 'RFC / Constancia fiscal', numero: 'RFC', formato: 'carta', datos: ['idCIF'], avisoDias: 0, sinArchivo: true, pdfCompleto: true },
  nss: { titulo: 'Seguridad Social (México)', numero: 'NSS', formato: 'carta', datos: [], avisoDias: 0, sinArchivo: true },
  dni: { titulo: 'DNI (España)', numero: 'Número de DNI', formato: 'tarjeta', datos: ['Número de soporte'], avisoDias: 120 },
  nie: { titulo: 'NIE / TIE (España)', numero: 'NIE', formato: 'tarjeta', datos: ['Número de soporte'], avisoDias: 120 },
  nuss: { titulo: 'Seguridad Social (España)', numero: 'Número de afiliación (NUSS)', formato: 'carta', datos: [], avisoDias: 0, sinArchivo: true },
  cuenta_bancaria: { titulo: 'Cuenta bancaria', numero: 'Número de cuenta', formato: 'carta', datos: ['CLABE', 'IBAN', 'SWIFT / BIC'], avisoDias: 0, sinArchivo: true, pistaNombre: 'Banco y alias (p. ej. BBVA nómina)' },
  tarjeta_sanitaria: { titulo: 'Tarjeta sanitaria', numero: 'Código (CIP)', formato: 'tarjeta', datos: ['Comunidad autónoma'], avisoDias: 60 },
  acta_nacimiento: { titulo: 'Acta de nacimiento', numero: 'Identificador electrónico', formato: 'carta', datos: [], avisoDias: 0, pdfCompleto: true },
  residencia: { titulo: 'Tarjeta de residencia', numero: 'Número de documento', formato: 'tarjeta', datos: [], avisoDias: 180 },
  seguro_medico: { titulo: 'Seguro médico', numero: 'Número de póliza', formato: 'tarjeta', datos: ['Aseguradora', 'Número de certificado', 'Teléfono de siniestros'], avisoDias: 45 },
  cartilla_vacunacion: { titulo: 'Cartilla de vacunación', numero: 'Folio', formato: 'carta', datos: [], avisoDias: 0, pdfCompleto: true },
  cedula_profesional: { titulo: 'Título / Cédula profesional', numero: 'Número de cédula', formato: 'carta', datos: [], avisoDias: 0, pdfCompleto: true },
  viajero_frecuente: { titulo: 'Viajero frecuente', numero: 'Número de socio', formato: 'tarjeta', datos: ['Programa'], avisoDias: 0, sinArchivo: true },
  otro: { titulo: 'Otro', numero: 'Número', formato: 'libre', datos: [], avisoDias: 60, pdfCompleto: true },
};

export const ORDEN_TIPOS = Object.keys(TIPOS) as TipoDocumento[];

export const PARENTESCOS: Record<Parentesco, string> = {
  yo: 'Yo',
  pareja: 'Pareja',
  hijo: 'Hijo',
  hija: 'Hija',
  otro: 'Otro',
};

/** Familias de documentos para agrupar y dar color en la pantalla. */
export type Categoria = 'identidad' | 'viaje' | 'oficial' | 'salud' | 'banca' | 'otro';

export const CATEGORIAS: Record<Categoria, { titulo: string; tipos: TipoDocumento[] }> = {
  identidad: { titulo: 'Identidad', tipos: ['pasaporte', 'dni', 'ine', 'nie', 'residencia', 'licencia', 'acta_nacimiento'] },
  viaje: { titulo: 'Viajes', tipos: ['visa', 'esta', 'eta', 'global_entry', 'viajero_frecuente'] },
  oficial: { titulo: 'Números oficiales', tipos: ['curp', 'rfc', 'nss', 'nuss', 'cedula_profesional'] },
  salud: { titulo: 'Salud', tipos: ['seguro_medico', 'tarjeta_sanitaria', 'cartilla_vacunacion'] },
  banca: { titulo: 'Cuentas bancarias', tipos: ['cuenta_bancaria'] },
  otro: { titulo: 'Otros', tipos: ['otro'] },
};

export const categoriaDe = (tipo: TipoDocumento): Categoria =>
  (Object.keys(CATEGORIAS) as Categoria[]).find(c => CATEGORIAS[c].tipos.includes(tipo)) ?? 'otro';

/** Nombre a mostrar: el propio si lo tiene, si no el del tipo. */
export const tituloDocumento = (d: Pick<Documento, 'tipo' | 'nombre'>) => d.nombre?.trim() || TIPOS[d.tipo].titulo;
