import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { descargarArchivo, urlFirmada } from '@/hooks/useDocumentos';
import { cn } from '@/lib/utils';
import { paginasPdf } from './paginasPdf';

/** URL firmada cacheada 8 minutos (caduca a los 10). */
export const useUrlFirmada = (ruta: string | null) =>
  useQuery({ queryKey: ['documentos', 'url', ruta], queryFn: () => urlFirmada(ruta!), enabled: !!ruta, staleTime: 8 * 60_000, gcTime: 9 * 60_000 });

/** Primera página de un PDF como imagen pequeña. */
const miniaturaPdf = async (blob: Blob) => {
  const { paginas, total } = await paginasPdf(blob, { lado: 480, max: 1 });
  return { src: paginas[0].toDataURL('image/jpeg', 0.8), hojas: total };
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
  const { data: firmada } = useUrlFirmada(ruta && !esPdf ? ruta : null);
  const { data: paginaPdf, isError: pdfIlegible } = useQuery({
    queryKey: ['documentos', 'miniPdf', ruta ?? blob],
    queryFn: async () => miniaturaPdf(ruta ? await descargarArchivo(ruta) : blob!),
    enabled: !!esPdf && !!(ruta || blob),
    staleTime: Infinity,
    retry: false,
  });
  const [local, setLocal] = useState<string>();
  useEffect(() => {
    if (!blob || esPdf) return;
    const u = URL.createObjectURL(blob);
    setLocal(u);
    return () => URL.revokeObjectURL(u);
  }, [blob, esPdf]);
  const src = esPdf ? paginaPdf?.src : local ?? firmada;

  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cn('relative overflow-hidden rounded-md border bg-muted flex items-center justify-center', onClick && 'hover:ring-2 hover:ring-primary', className)}>
      {src ? <img src={src} alt="" className="h-full w-full object-contain" />
        : esPdf && pdfIlegible ? <FileText className="h-6 w-6 text-muted-foreground" aria-label="PDF" />
          : <span className="h-full w-full animate-pulse bg-muted" />}
      {esPdf && (
        <span className="absolute right-1 top-1 rounded bg-background/90 px-1 text-[10px] font-medium">
          PDF{paginaPdf && paginaPdf.hojas > 1 ? ` · ${paginaPdf.hojas} hojas` : ''}
        </span>
      )}
    </button>
  );
}
