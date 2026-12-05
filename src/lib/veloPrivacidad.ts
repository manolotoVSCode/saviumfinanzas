/** Preferencia del velo de privacidad: minutos sin actividad antes de desenfocar; 0 = nunca. Se guarda en este navegador. */
const CLAVE = 'savium.veloMinutos';
const EVENTO = 'savium:velo-minutos';

export const MINUTOS_VELO_PREDETERMINADOS = 3;
export const OPCIONES_MINUTOS_VELO = [0, 1, 3, 5, 10, 15] as const;

export function leerMinutosVelo(): number {
  const guardado = localStorage.getItem(CLAVE);
  const n = guardado === null ? NaN : Number(guardado);
  return (OPCIONES_MINUTOS_VELO as readonly number[]).includes(n) ? n : MINUTOS_VELO_PREDETERMINADOS;
}

export function guardarMinutosVelo(minutos: number) {
  localStorage.setItem(CLAVE, String(minutos));
  window.dispatchEvent(new Event(EVENTO));
}

/** Avisa cuando cambia la preferencia, en esta pestaña o en otra del mismo navegador. */
export function alCambiarMinutosVelo(fn: () => void) {
  const enOtraPestana = (e: StorageEvent) => { if (e.key === CLAVE) fn(); };
  window.addEventListener(EVENTO, fn);
  window.addEventListener('storage', enOtraPestana);
  return () => {
    window.removeEventListener(EVENTO, fn);
    window.removeEventListener('storage', enOtraPestana);
  };
}
