import { useEffect, useRef, useState } from 'react';
import { EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { alCambiarMinutosVelo, leerMinutosVelo } from '@/lib/veloPrivacidad';

/** Espera en milisegundos según Configuración → Privacidad; 0 = desactivado. */
const esperaMs = () => {
  // En desarrollo se puede acortar para probar: localStorage 'savium.veloMs' = milisegundos.
  const prueba = import.meta.env.DEV && Number(localStorage.getItem('savium.veloMs'));
  if (prueba) return prueba;
  return leerMinutosVelo() * 60 * 1000;
};

/** Lo que cuenta como actividad dentro de la página. Fuera de Savium no llega ningún evento: eso es inactividad. */
const EVENTOS_ACTIVIDAD = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/**
 * Tras los minutos elegidos en Configuración sin actividad dentro de Savium, desenfoca toda la pantalla para que nadie que pase vea las cifras.
 * Mover el ratón no la descubre: hace falta un clic (o toque) dentro de la página, y ese clic no llega a lo que hay debajo.
 * No es un bloqueo: no pide contraseña.
 */
export function VeloPrivacidad() {
  const { user } = useAuth();
  const [velado, setVelado] = useState(false);
  const temporizador = useRef<number>();
  const ultimaActividad = useRef(Date.now());
  const [espera, setEspera] = useState(esperaMs);

  useEffect(() => alCambiarMinutosVelo(() => setEspera(esperaMs())), []);

  useEffect(() => {
    if (!user || espera <= 0) {
      setVelado(false);
      return;
    }
    if (velado) return;

    const programar = () => {
      window.clearTimeout(temporizador.current);
      const restante = espera - (Date.now() - ultimaActividad.current);
      if (restante <= 0) {
        setVelado(true);
        return;
      }
      temporizador.current = window.setTimeout(programar, restante);
    };

    // Reiniciar el reloj solo actualiza la marca de tiempo; el temporizador se reprograma al vencer.
    const actividad = () => {
      ultimaActividad.current = Date.now();
    };

    // Al volver a la pestaña o despertar la laptop, los temporizadores pudieron quedar congelados: se revisa al momento.
    const alVolver = () => {
      if (document.visibilityState === 'visible') programar();
    };

    ultimaActividad.current = Date.now();
    programar();
    EVENTOS_ACTIVIDAD.forEach(e => window.addEventListener(e, actividad, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);

    return () => {
      window.clearTimeout(temporizador.current);
      EVENTOS_ACTIVIDAD.forEach(e => window.removeEventListener(e, actividad, { capture: true }));
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [user, velado, espera]);

  // Mientras está velado, el teclado no debe llegar a la página (por ejemplo, Enter sobre un botón enfocado).
  useEffect(() => {
    if (!velado) return;
    const bloquear = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', bloquear, { capture: true });
    return () => window.removeEventListener('keydown', bloquear, { capture: true });
  }, [velado]);

  if (!velado) return null;

  // Se frena todo el clic: que no llegue a la página ni cierre un diálogo abierto (Radix cierra con pointerdown fuera).
  const frenar = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const descubrir = (e: React.MouseEvent) => {
    frenar(e);
    ultimaActividad.current = Date.now();
    setVelado(false);
  };

  return (
    <div
      role="button"
      aria-label="Pantalla oculta por inactividad. Haz clic para mostrarla."
      onPointerDown={frenar}
      onMouseDown={frenar}
      onPointerUp={frenar}
      onClick={descubrir}
      className="pointer-events-auto fixed inset-0 z-[300] flex cursor-pointer select-none items-center justify-center bg-background/30"
      style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-background/80 px-6 py-4 text-center shadow-lg">
        <EyeOff className="h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium">Haz clic para mostrar Savium</p>
      </div>
    </div>
  );
}
