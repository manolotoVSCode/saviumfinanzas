import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useUrlFirmada } from './Miniatura';

/** Ver una foto en grande; los PDF se abren en otra pestaña con la URL firmada. */
export function VisorArchivo({ ruta, onCerrar }: { ruta: string | null; onCerrar: () => void }) {
  const { data: url } = useUrlFirmada(ruta);
  const esPdf = ruta?.endsWith('.pdf');
  return (
    <Dialog open={!!ruta} onOpenChange={a => !a && onCerrar()}>
      <DialogContent className="max-w-4xl">
        <DialogTitle className="sr-only">Documento</DialogTitle>
        {url && !esPdf && <img src={url} alt="Documento" className="max-h-[75vh] w-full object-contain rounded-md" />}
        {url && esPdf && <iframe src={url} title="Documento PDF" className="h-[75vh] w-full rounded-md border" />}
        {url && (
          <Button asChild variant="outline" className="justify-self-end">
            <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-2" />Abrir en otra pestaña</a>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
