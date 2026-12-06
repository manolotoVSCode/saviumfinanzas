import type { Alert } from '@/lib/finance/alerts';
import { fechaCorta } from './nota';
import { Documento, Persona, tituloDocumento } from './tipos';
import { aFecha, diasParaVencer, estadoVigencia, textoVigencia } from './vigencia';

/** Por vencer con este margen o menos ya es urgente. */
const DIAS_ALTA = 30;

/**
 * Documentos vencidos o dentro de su plazo de aviso (avisoDias de cada tipo), para Alertas y el
 * Dashboard. La clave lleva la fecha y el estado: al renovar (fecha nueva) o al vencer, vuelve a avisar
 * aunque se hubiera descartado antes.
 */
export const documentoAlerts = (
  { documentos, personas }: { documentos: Pick<Documento, 'id' | 'persona_id' | 'tipo' | 'nombre' | 'vence'>[]; personas: Pick<Persona, 'id' | 'nombre'>[] },
  now: Date,
): Alert[] => {
  const nombre = new Map(personas.map(p => [p.id, p.nombre.trim().split(/\s+/)[0]]));
  const salida: Alert[] = [];
  for (const d of documentos) {
    const estado = estadoVigencia(d, now);
    if (!d.vence || (estado !== 'vencido' && estado !== 'por_vencer')) continue;
    const dias = diasParaVencer(d.vence, now);
    const quien = nombre.get(d.persona_id);
    const texto = textoVigencia(d.vence, now);
    salida.push({
      key: `documento:${d.id}:${d.vence}:${estado}`,
      type: 'documento',
      title: quien ? `${tituloDocumento(d)} de ${quien}` : tituloDocumento(d),
      detail: `${texto[0].toUpperCase()}${texto.slice(1)} (${fechaCorta(d.vence)})`,
      currency: 'MXN',
      date: aFecha(d.vence),
      href: '/documentos',
      severity: estado === 'vencido' || dias <= DIAS_ALTA ? 'alta' : 'media',
    });
  }
  return salida.sort((a, b) => a.date.getTime() - b.date.getTime());
};
