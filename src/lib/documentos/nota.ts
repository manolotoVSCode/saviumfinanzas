import { aFecha } from './vigencia';
import { categoriaDe, Documento, Persona, TIPOS, tituloDocumento } from './tipos';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** '2030-03-11' → '11 mar 2030'. */
export const fechaCorta = (iso: string) => {
  const f = aFecha(iso);
  return `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}`;
};

export interface OpcionesNota {
  /** Incluir las notas privadas del documento. */
  notas?: boolean;
}

/** Líneas de la nota de un documento: lo que acompaña al archivo al compartirlo. */
export function lineasNota(doc: Documento, persona: Persona | undefined, op: OpcionesNota = {}): string[] {
  const info = TIPOS[doc.tipo];
  const lineas = [`${tituloDocumento(doc)}${persona ? ` — ${persona.nombre}` : ''}`];
  if (doc.numero?.trim()) lineas.push(`${info.numero}: ${doc.numero.trim()}`);
  for (const d of doc.datos) {
    if (d.etiqueta.trim() && d.valor.trim()) lineas.push(`${d.etiqueta.trim()}: ${d.valor.trim()}`);
  }
  if (doc.pais?.trim()) lineas.push(`País: ${doc.pais.trim()}`);
  // La fecha de nacimiento acompaña a identificaciones y viajes; nunca a una cuenta bancaria.
  const categoria = categoriaDe(doc.tipo);
  if (persona?.nacimiento && (categoria === 'identidad' || categoria === 'viaje')) lineas.push(`Fecha de nacimiento: ${fechaCorta(persona.nacimiento)}`);
  // El tipo de sangre solo acompaña a los documentos de salud.
  if (persona?.tipo_sangre && (doc.tipo === 'seguro_medico' || doc.tipo === 'tarjeta_sanitaria' || doc.tipo === 'cartilla_vacunacion')) {
    lineas.push(`Tipo de sangre: ${persona.tipo_sangre}`);
  }
  if (doc.emitido) lineas.push(`Expedición: ${fechaCorta(doc.emitido)}`);
  if (doc.vence) lineas.push(`Vencimiento: ${fechaCorta(doc.vence)}`);
  if (op.notas && doc.notas?.trim()) lineas.push('', doc.notas.trim());
  return lineas;
}

/** Nota de varios documentos, separados por una línea en blanco. */
export function textoNota(docs: Documento[], personas: Persona[], op: OpcionesNota = {}): string {
  const porId = new Map(personas.map(p => [p.id, p]));
  return docs.map(d => lineasNota(d, porId.get(d.persona_id), op).join('\n')).join('\n\n');
}

/** Nombre de archivo sin acentos ni símbolos: «Pasaporte - Ana.pdf». */
export function nombreArchivo(docs: Documento[], personas: Persona[]): string {
  const porId = new Map(personas.map(p => [p.id, p]));
  const base = docs.length === 1
    ? `${tituloDocumento(docs[0])} - ${porId.get(docs[0].persona_id)?.nombre ?? ''}`
    : `Documentos (${docs.length})`;
  const limpio = base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s()-]/g, '').replace(/\s+/g, ' ').trim();
  return `${limpio || 'Documento'}.pdf`;
}
