/**
 * Periodos del filtro de Movimientos. Además de estos atajos se admite un mes concreto 'YYYY-MM'.
 * 'ultimos-3' son el mes actual y los dos anteriores.
 */
export const PERIODOS = [
  ['all', 'Todo'],
  ['este-mes', 'Este mes'],
  ['mes-anterior', 'Mes anterior'],
  ['ultimos-3', 'Últimos 3 meses'],
  ['este-anio', 'Este año'],
  ['anio-anterior', 'Año anterior'],
] as const;

const indiceMes = (d: Date) => d.getFullYear() * 12 + d.getMonth();

export function enPeriodo(fecha: Date, periodo: string, hoy: Date): boolean {
  const m = indiceMes(fecha);
  const actual = indiceMes(hoy);
  switch (periodo) {
    case 'all': return true;
    case 'este-mes': return m === actual;
    case 'mes-anterior': return m === actual - 1;
    case 'ultimos-3': return m >= actual - 2 && m <= actual;
    case 'este-anio': return fecha.getFullYear() === hoy.getFullYear();
    case 'anio-anterior': return fecha.getFullYear() === hoy.getFullYear() - 1;
    default: {
      const [a, mes] = periodo.split('-').map(Number);
      return !Number.isNaN(a) && !Number.isNaN(mes) && fecha.getFullYear() === a && fecha.getMonth() + 1 === mes;
    }
  }
}

/** Nombre del periodo para mostrarlo: el del atajo o «Noviembre 2026» para un mes concreto. */
export function etiquetaPeriodo(periodo: string): string {
  const atajo = PERIODOS.find(([v]) => v === periodo);
  if (atajo) return atajo[1];
  const [a, mes] = periodo.split('-').map(Number);
  if (Number.isNaN(a) || Number.isNaN(mes)) return periodo;
  const texto = new Date(a, mes - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
