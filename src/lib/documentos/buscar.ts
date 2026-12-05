/** Búsqueda en Documentos: por palabra (persona, tipo, nombre, números, país, notas) y por país. */
import { Documento, Persona, TIPOS, tituloDocumento } from './tipos';

/** Minúsculas y sin acentos, para que «espana» encuentre «España». */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Países presentes, sin repetir (sin importar mayúsculas ni acentos), en orden alfabético. */
export function paisesDe(docs: Pick<Documento, 'pais'>[]): string[] {
  const vistos = new Map<string, string>();
  for (const d of docs) {
    const p = d.pais?.trim();
    if (p && !vistos.has(normalizar(p))) vistos.set(normalizar(p), p);
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Documentos que pasan los filtros. Cada palabra del texto debe aparecer en el documento o en el nombre de su persona;
 * el número se compara también sin espacios ni guiones. País vacío = todos.
 */
export function filtrarDocumentos(docs: Documento[], personas: Persona[], texto: string, pais: string | null): Documento[] {
  const nombre = new Map(personas.map(p => [p.id, p.nombre]));
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  const paisN = pais ? normalizar(pais) : null;
  return docs.filter(d => {
    if (paisN && normalizar(d.pais ?? '') !== paisN) return false;
    if (palabras.length === 0) return true;
    const campos = [
      nombre.get(d.persona_id) ?? '', tituloDocumento(d), TIPOS[d.tipo].titulo, d.numero ?? '', d.pais ?? '', d.notas ?? '',
      ...d.datos.flatMap(x => [x.etiqueta, x.valor]),
    ];
    const pajar = normalizar(campos.join(' '));
    const compacto = pajar.replace(/[\s-]/g, '');
    return palabras.every(p => pajar.includes(p) || compacto.includes(p.replace(/-/g, '')));
  });
}
