import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { alCambiarMinutosVelo, guardarMinutosVelo, leerMinutosVelo, OPCIONES_MINUTOS_VELO } from '@/lib/veloPrivacidad';

const titulo = (minutos: number) => (minutos === 0 ? 'Nunca' : `${minutos} min`);

/** Minutos sin actividad antes de desenfocar la pantalla. Mismo estilo que el selector de Apariencia. */
export const VeloPrivacidadSelector = () => {
  const [minutos, setMinutos] = useState(leerMinutosVelo);
  useEffect(() => alCambiarMinutosVelo(() => setMinutos(leerMinutosVelo())), []);

  return (
    <div role="radiogroup" aria-label="Desenfocar la pantalla tras" className="inline-flex flex-wrap rounded-lg bg-muted p-1 gap-1">
      {OPCIONES_MINUTOS_VELO.map(valor => {
        const activa = minutos === valor;
        return (
          <button
            key={valor}
            type="button"
            role="radio"
            aria-checked={activa}
            onClick={() => guardarMinutosVelo(valor)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              activa ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {titulo(valor)}
          </button>
        );
      })}
    </div>
  );
};
