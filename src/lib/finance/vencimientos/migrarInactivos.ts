/**
 * Sube a la base los pagos anuales que este navegador tenía desactivados. Solo limpia lo local si se guardó:
 * ante cualquier fallo no se pierde nada y se reintenta otro día.
 */
export const migrarInactivos = async ({ soloLectura, leer, guardar, limpiar }: {
  soloLectura: boolean;
  leer: () => string | null;
  guardar: (ids: string[]) => Promise<void>;
  limpiar: () => void;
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
  try {
    await guardar(ids);
  } catch {
    return false;
  }
  try { limpiar(); } catch { /* se reintentará; guardar es idempotente */ }
  return true;
};
