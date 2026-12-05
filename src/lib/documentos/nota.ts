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

const esSalud = (d: Documento) => categoriaDe(d.tipo) === 'salud';
const llevaNacimiento = (d: Documento) => ['identidad', 'viaje'].includes(categoriaDe(d.tipo));

/**
 * Nota de uno o varios documentos. Uno: como `lineasNota`. Varios: agrupados por persona, con su nombre
 * (y fecha de nacimiento o tipo de sangre si alguno de sus documentos los lleva) una sola vez arriba,
 * y debajo cada documento con sus números, sin repetir la persona.
 */
export function textoNota(docs: Documento[], personas: Persona[], op: OpcionesNota = {}): string {
  const porId = new Map(personas.map(p => [p.id, p]));
  if (docs.length === 1) return lineasNota(docs[0], porId.get(docs[0].persona_id), op).join('\n');
  const orden = new Map(personas.map((p, i) => [p.id, i]));
  const ids = [...new Set(docs.map(d => d.persona_id))].sort((a, b) => (orden.get(a) ?? 99) - (orden.get(b) ?? 99));
  return ids.map(id => {
    const persona = porId.get(id);
    const suyos = docs.filter(d => d.persona_id === id);
    const cabecera = [persona?.nombre ?? 'Sin persona'];
    if (persona?.nacimiento && suyos.some(llevaNacimiento)) cabecera.push(`Fecha de nacimiento: ${fechaCorta(persona.nacimiento)}`);
    if (persona?.tipo_sangre && suyos.some(esSalud)) cabecera.push(`Tipo de sangre: ${persona.tipo_sangre}`);
    // Cada documento sin la persona: su nombre ya va en la cabecera del grupo.
    const cuerpos = suyos.map(d => lineasNota(d, undefined, op).join('\n'));
    return [cabecera.join('\n'), ...cuerpos].join('\n\n');
  }).join('\n\n\n');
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
