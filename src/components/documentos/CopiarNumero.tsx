import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  etiqueta: string;
  valor: string;
  className?: string;
}

/** Un clic copia el número. Muestra la etiqueta y el valor; confirma con una palomita. */
export function CopiarNumero({ etiqueta, valor, className }: Props) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    await navigator.clipboard.writeText(valor);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copiar}
      title={`Copiar ${etiqueta}`}
      aria-label={`Copiar ${etiqueta}: ${valor}`}
      className={cn(
        'group inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors hover:border-primary hover:bg-primary/5',
        copiado && 'border-primary bg-primary/10',
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-[11px] leading-tight text-muted-foreground truncate">{etiqueta}</span>
        <span className="block font-mono text-sm leading-tight truncate">{valor}</span>
      </span>
      {copiado
        ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        : <Copy className="h-4 w-4 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" aria-hidden />}
      <span className="sr-only" aria-live="polite">{copiado ? 'Copiado' : ''}</span>
    </button>
  );
}
