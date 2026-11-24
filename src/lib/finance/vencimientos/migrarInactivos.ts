/**
 * Sube a la base los pagos anuales que este navegador tenía desactivados, solo los de categorías de esta cuenta
 * (en el navegador puede haber entrado otra). Lo demás se queda donde estaba. Ante cualquier fallo no se pierde
 * nada y se reintenta otro día.
 */
export const migrarInactivos = async ({ soloLectura, categorias, leer, guardar, limpiar }: {
  soloLectura: boolean;
  categorias: () => Promise<Set<string>>;
  leer: () => string | null;
  guardar: (ids: string[]) => Promise<void>;
  /** Deja en el navegador solo lo que no se subió. */
  limpiar: (resto: string[]) => void;
}): Promise<boolean> => {
  if (soloLectura) return false;
  let ids: string[];
  try {
    const datos: unknown = JSON.parse(leer() ?? 'null');
    if (!Array.isArray(datos)) return false;
    ids = [...new Set(datos.filter((x): x is string => typeof x === 'string' && x !== ''))];
  } catch {
    return false;
  }
  if (ids.length === 0) return false;
  let suyos: string[];
  try {
    const propias = [...await categorias()];
    suyos = ids.filter(id => propias.some(c => id.startsWith(`${c}-`)));
    if (suyos.length === 0) return false;
    await guardar(suyos);
  } catch {
    return false;
  }
  try { limpiar(ids.filter(id => !suyos.includes(id))); } catch { /* se reintentará; guardar es idempotente */ }
  return true;
};
