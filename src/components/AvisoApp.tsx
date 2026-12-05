import { Button } from '@/components/ui/button';

/** Savium Finance en el App Store (no listada: solo se llega con el enlace). */
export const URL_APP_STORE = 'https://apps.apple.com/app/id6820799492';

/** Solo iPhone (y iPod): en iPad la web sigue disponible, igual que en computadora. */
const esIPhone = () => /iPhone|iPod/.test(navigator.userAgent);

/**
 * En el navegador de un iPhone la web no se usa: se muestra solo la invitación a abrir o descargar la app nativa,
 * sin opción de seguir. En Android no sale: no hay app.
 */
export function AvisoApp() {
  if (!esIPhone()) return null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="aviso-app-titulo"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-background p-6">
      <div className="max-w-[340px] text-center space-y-4">
        <img src="/icons/apple-touch-icon.png" alt="" className="mx-auto h-16 w-16 rounded-[22%]" />
        <h1 id="aviso-app-titulo" className="text-lg font-semibold">Savium para iPhone</h1>
        <p className="text-sm text-muted-foreground">
          En el iPhone Savium se usa desde la app: Face ID, notificaciones y apuntar un gasto en segundos.
          La web sigue disponible en la computadora y en el iPad.
        </p>
        <Button asChild className="w-full">
          <a href={URL_APP_STORE}>Abrir en el App Store</a>
        </Button>
      </div>
    </div>
  );
}
