import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useUrlFirmada } from './Miniatura';

/**
 * Ver los archivos de un documento en grande: fotos dentro y PDF en un marco, con flechas (y ← →)
 * para pasar de uno a otro. Siempre se puede abrir en otra pestaña.
 */
export function VisorArchivo({ titulo, rutas, inicial, onCerrar }: { titulo?: string; rutas: string[]; inicial: number; onCerrar: () => void }) {
  const [i, setI] = useState(inicial);
  useEffect(() => setI(inicial), [inicial, rutas]);
  const ruta = rutas[i] ?? null;
  const { data: url, isLoading } = useUrlFirmada(ruta);
  const esPdf = ruta?.endsWith('.pdf');
  const varios = rutas.length > 1;
  const mover = (d: number) => setI(x => (x + d + rutas.length) % rutas.length);
  return (
    <Dialog open={rutas.length > 0} onOpenChange={a => !a && onCerrar()}>
      <DialogContent className="max-w-4xl"
        onKeyDown={e => { if (!varios) return; if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); }}>
        <DialogTitle className={titulo ? 'text-base' : 'sr-only'}>{titulo ?? 'Documento'}{varios ? ` · ${i + 1} de ${rutas.length}` : ''}</DialogTitle>
        <div className="relative">
          {isLoading && <div className="h-[60vh] w-full animate-pulse rounded-md bg-muted" />}
          {url && !esPdf && <img src={url} alt={titulo ?? 'Documento'} className="max-h-[75vh] w-full object-contain rounded-md" />}
          {url && esPdf && <iframe src={url} title={titulo ?? 'Documento PDF'} className="h-[75vh] w-full rounded-md border" />}
          {varios && (
            <>
              <Button type="button" variant="secondary" size="icon" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full shadow" aria-label="Anterior" onClick={() => mover(-1)}><ChevronLeft className="h-5 w-5" /></Button>
              <Button type="button" variant="secondary" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full shadow" aria-label="Siguiente" onClick={() => mover(1)}><ChevronRight className="h-5 w-5" /></Button>
            </>
          )}
        </div>
        {url && (
          <Button asChild variant="outline" className="justify-self-end">
            <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-2" />Abrir en otra pestaña</a>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
