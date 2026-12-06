import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { descargarArchivo, subirMini, urlFirmada } from '@/hooks/useDocumentos';
import { cn } from '@/lib/utils';
import { crearMini, rutaMini } from './mini';

/** URL firmada cacheada 8 minutos (caduca a los 10). */
export const useUrlFirmada = (ruta: string | null) =>
  useQuery({ queryKey: ['documentos', 'url', ruta], queryFn: () => urlFirmada(ruta!), enabled: !!ruta, staleTime: 8 * 60_000, gcTime: 9 * 60_000 });

/**
 * La miniatura guardada (unos KB). Si aún no existe (archivos anteriores a la 11.15), se crea una vez
 * a partir del original, se sube y se muestra; las siguientes veces ya sale la ligera.
 */
const cargarMini = async (ruta: string): Promise<string> => {
  try {
    return URL.createObjectURL(await descargarArchivo(rutaMini(ruta)));
  } catch {
    const original = await descargarArchivo(ruta);
    const mini = (await subirMini(ruta, original)) ?? (await crearMini(original));
    return URL.createObjectURL(mini);
  }
};

interface Props {
  /** Ruta guardada en el bucket, o un blob recién encuadrado. */
  ruta?: string;
  blob?: Blob;
  className?: string;
  onClick?: () => void;
}

export function Miniatura({ ruta, blob, className, onClick }: Props) {
  const esPdf = ruta ? ruta.endsWith('.pdf') : blob?.type === 'application/pdf';
  const { data: guardada, isError } = useQuery({
    queryKey: ['documentos', 'mini', ruta],
    queryFn: () => cargarMini(ruta!),
    enabled: !!ruta,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  });
  // Recién elegido en el editor: se dibuja aquí mismo, sin subir nada.
  const [local, setLocal] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    let u: string | undefined;
    let vivo = true;
    crearMini(blob).then(m => { if (vivo) { u = URL.createObjectURL(m); setLocal(u); } }).catch(() => undefined);
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [blob]);
  const src = blob ? local : guardada;

  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cn('relative overflow-hidden rounded-md border bg-muted flex items-center justify-center', onClick && 'hover:ring-2 hover:ring-primary', className)}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover object-top" />
        : isError ? <FileText className="h-6 w-6 text-muted-foreground" aria-label="Archivo" />
          : <span className="h-full w-full animate-pulse bg-muted" />}
      {esPdf && <span className="absolute right-0.5 top-0.5 rounded bg-background/90 px-1 text-[9px] font-medium">PDF</span>}
    </button>
  );
}
