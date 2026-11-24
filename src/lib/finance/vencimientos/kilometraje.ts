import { LecturaKm, REGLAS } from './tipos';

const DIA_MS = 86_400_000;
const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DIA_MS;
const porFecha = (lecturas: LecturaKm[]) => [...lecturas].sort((a, b) => a.fecha.localeCompare(b.fecha));

/** km por día: el real entre las dos últimas lecturas si distan lo bastante; si no, los km al año. */
const ritmo = (ordenadas: LecturaKm[]): number | null => {
  const ultima = ordenadas.at(-1), previa = ordenadas.at(-2);
  if (ultima && previa) {
    const dias = dia(ultima.fecha) - dia(previa.fecha);
    if (dias >= REGLAS.diasRitmo) return (ultima.km - previa.km) / dias;
  }
  const anual = [...ordenadas].reverse().find(l => l.km_anual !== null)?.km_anual;
  return anual ? anual / 365 : null;
};

/** Kilómetros estimados de un activo ese día; null si no hay con qué estimarlos. */
export const kmEstimado = (lecturas: LecturaKm[], fecha: string): number | null => {
  const o = porFecha(lecturas);
  const ultima = o.at(-1);
  const r = ritmo(o);
  if (!ultima || r === null) return null;
  return Math.max(0, Math.round(ultima.km + r * (dia(fecha) - dia(ultima.fecha))));
};

/** Día en que se estima alcanzar `km`; null si no se sabe o no avanza. */
export const fechaParaKm = (lecturas: LecturaKm[], km: number): string | null => {
  const o = porFecha(lecturas);
  const ultima = o.at(-1);
  const r = ritmo(o);
  if (!ultima || !r || r <= 0) return null;
  return new Date((dia(ultima.fecha) + Math.ceil((km - ultima.km) / r)) * DIA_MS).toISOString().slice(0, 10);
};
