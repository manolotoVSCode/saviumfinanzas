import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Mail, MessageCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { descargarArchivo } from '@/hooks/useDocumentos';
import { nombreArchivo, textoNota } from '@/lib/documentos/nota';
import { BloquePdf, crearPdf } from '@/lib/documentos/pdf';
import { Documento, Persona, tituloDocumento } from '@/lib/documentos/tipos';
import { medirJpeg, unirEnJpeg } from './imagen';
import { cn } from '@/lib/utils';

interface Props {
  documentos: Documento[];
  personas: Persona[];
  onCerrar: () => void;
}

export type FormatoSalida = 'pdf' | 'jpeg';

/**
 * Arma los archivos a enviar; sin fotos ni PDF en ningún documento, ninguno (se comparte solo el texto).
 * PDF: uno solo con la nota (tal como quedó editada) en la primera hoja y debajo las fotos de cada documento con su título.
 * JPEG: una imagen por documento con sus fotos juntas; la nota va en el mensaje.
 * Los PDF guardados completos van aparte, tal cual.
 */
async function armarArchivos(docs: Documento[], personas: Persona[], nota: string, formato: FormatoSalida, bajar: (ruta: string) => Promise<Blob>): Promise<File[]> {
  if (!docs.some(d => d.archivos.length)) return [];
  const porId = new Map(personas.map(p => [p.id, p]));
  const bloques: BloquePdf[] = [{ lineas: nota.split('\n'), imagenes: [] }];
  const jpegs: File[] = [];
  const originales: File[] = [];
  for (const d of docs) {
    if (!d.archivos.length) continue;
    const nombre = nombreArchivo([d], personas);
    const bloque: BloquePdf = { lineas: ['', `${tituloDocumento(d)} — ${porId.get(d.persona_id)?.nombre ?? ''}`], imagenes: [] };
    const fotos: Blob[] = [];
    const pdfsDelDoc = d.archivos.filter(r => r.endsWith('.pdf')).length;
    let k = 0;
    for (const ruta of d.archivos) {
      const blob = await bajar(ruta);
      if (ruta.endsWith('.pdf')) {
        // El PDF guardado completo va tal cual, con el nombre del documento.
        k++;
        originales.push(new File([blob], pdfsDelDoc === 1 ? nombre : nombre.replace(/\.pdf$/, ` (${k}).pdf`), { type: 'application/pdf' }));
        continue;
      }
      fotos.push(blob);
      if (formato === 'pdf') {
        const { ancho, alto } = await medirJpeg(blob);
        bloque.imagenes.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), ancho, alto });
      }
    }
    if (bloque.imagenes.length) bloques.push(bloque);
    if (formato === 'jpeg' && fotos.length) jpegs.push(new File([await unirEnJpeg(fotos)], nombre.replace(/\.pdf$/, '.jpg'), { type: 'image/jpeg' }));
  }
  if (formato === 'jpeg') return [...jpegs, ...originales];
  // Sin fotos que maquetar (solo PDF originales), no se envuelve nada: van los originales y el texto en el mensaje.
  if (bloques.length === 1) return originales;
  const nombrePdf = nombreArchivo(docs, personas);
  // Si el documento tiene fotos y un PDF original, el original no puede llamarse igual que el PDF armado.
  const aparte = originales.map(f => (f.name === nombrePdf ? new File([f], nombrePdf.replace(/\.pdf$/, ' (original).pdf'), { type: f.type }) : f));
  return [new File([crearPdf(bloques)], nombrePdf, { type: 'application/pdf' }), ...aparte];
}

const descargar = (f: File) => {
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/** Compartir uno o varios documentos: PDF con fotos a tamaño real y la nota con los datos, editable. */
export function CompartirDialog({ documentos, personas, onCerrar }: Props) {
  const { toast } = useToast();
  const [incluirNotas, setIncluirNotas] = useState(false);
  const [formato, setFormato] = useState<FormatoSalida>('pdf');
  const notaBase = useMemo(() => textoNota(documentos, personas, { notas: incluirNotas }), [documentos, personas, incluirNotas]);
  const [nota, setNota] = useState(notaBase);
  const [archivos, setArchivos] = useState<File[] | null>(null);
  useEffect(() => setNota(notaBase), [notaBase]);

  const abierto = documentos.length > 0;
  const asunto = documentos.length === 1 ? nombreArchivo(documentos, personas).replace(/\.pdf$/, '') : `Documentos (${documentos.length})`;

  const conArchivos = documentos.some(d => d.archivos.length > 0);
  /** Hay fotos que maquetar; si solo hay PDF originales, van tal cual y no hay formato que elegir. */
  const conFotos = documentos.some(d => d.archivos.some(r => !r.endsWith('.pdf')));
  // Las fotos se bajan una vez por apertura: rehacer el PDF al editar la nota no vuelve a descargarlas.
  const cache = useRef(new Map<string, Promise<Blob>>());
  useEffect(() => { if (!abierto) cache.current.clear(); }, [abierto]);
  const bajar = (ruta: string) => {
    if (!cache.current.has(ruta)) cache.current.set(ruta, descargarArchivo(ruta));
    return cache.current.get(ruta)!;
  };

  // La nota editada entra en el PDF; se espera a que deje de escribir.
  const [notaFinal, setNotaFinal] = useState(nota);
  useEffect(() => {
    const t = setTimeout(() => setNotaFinal(nota), 400);
    return () => clearTimeout(t);
  }, [nota]);

  // Se prepara al abrir y tras cada cambio: Safari solo abre la hoja de compartir
  // si navigator.share se llama en el mismo clic, sin esperar descargas.
  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    setArchivos(null);
    armarArchivos(documentos, personas, notaFinal, formato, bajar)
      .then(a => { if (!cancelado) setArchivos(a); })
      .catch(e => {
        console.error('Compartir documentos:', e);
        if (!cancelado) toast({ title: 'No se pudieron preparar los archivos', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
      });
    return () => { cancelado = true; };
  }, [abierto, documentos, personas, notaFinal, formato, toast]);
  const preparando = archivos === null || notaFinal !== nota;

  /** Hoja del sistema (Safari en Mac y iPhone): ofrece Mail, WhatsApp, Mensajes, AirDrop… con el PDF adjunto. */
  const compartir = () => {
    if (!archivos) return;
    const datos: ShareData = archivos.length ? { files: archivos, title: asunto, text: nota } : { title: asunto, text: nota };
    if (!navigator.canShare?.(datos)) {
      archivos.forEach(descargar);
      toast({ title: 'Este navegador no comparte archivos', description: 'Se descargaron los archivos; usa WhatsApp o Correo para enviarlos con la nota.' });
      return;
    }
    navigator.share(datos).then(onCerrar).catch(e => {
      if (e instanceof DOMException && e.name === 'AbortError') return; // Cerró la hoja sin enviar.
      toast({ title: 'No se pudo compartir', description: e instanceof Error ? e.message : undefined, variant: 'destructive' });
    });
  };

  /** Sin hoja de compartir: se descarga el PDF y se abre el destino con la nota; el PDF se adjunta a mano. */
  const abrirCon = (destino: 'whatsapp' | 'correo') => {
    if (!archivos) return;
    archivos.forEach(descargar);
    const url = destino === 'whatsapp'
      ? `https://wa.me/?text=${encodeURIComponent(nota)}`
      : `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(nota)}`;
    window.open(url, '_blank', 'noopener');
    if (archivos.length) toast({ title: 'Archivos descargados', description: 'Adjúntalos en el mensaje: están en tu carpeta de descargas.' });
  };

  const copiarNota = async () => {
    await navigator.clipboard.writeText(nota);
    toast({ title: 'Texto copiado' });
  };

  const puedeCompartir = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  return (
    <Dialog open={abierto} onOpenChange={a => !a && onCerrar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Compartir {documentos.length === 1 ? 'documento' : `${documentos.length} documentos`}</DialogTitle>
          <DialogDescription>
            {!conArchivos
              ? 'Ninguno tiene foto: se envía solo el texto.'
              : !conFotos
                ? 'Se envía el PDF original tal cual, con todas sus hojas; el texto va en el mensaje.'
              : formato === 'pdf'
                ? 'Un PDF con este texto en la primera hoja y las fotos a tamaño real, que impreso sirve como copia.'
                : 'Una imagen por documento con foto, con frente y reverso juntos. El texto va en el mensaje.'} Puedes editar el texto antes.
          </DialogDescription>
        </DialogHeader>

        {conFotos && <div role="radiogroup" aria-label="Formato" className="inline-flex self-start rounded-lg bg-muted p-1 gap-1">
          {(['pdf', 'jpeg'] as const).map(f => (
            <button key={f} type="button" role="radio" aria-checked={formato === f} onClick={() => setFormato(f)}
              className={cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                formato === f ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {f === 'pdf' ? 'PDF' : 'JPEG'}
            </button>
          ))}
        </div>}

        <Textarea rows={Math.min(14, nota.split('\n').length + 1)} value={nota} onChange={e => setNota(e.target.value)} className="font-mono text-xs" />
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={incluirNotas} onCheckedChange={setIncluirNotas} />
          Incluir mis notas privadas
        </label>

        <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
          {puedeCompartir && (
            <Button type="button" onClick={compartir} disabled={preparando} className="w-full">
              <Share2 className="h-4 w-4 mr-2" />{preparando ? 'Preparando…' : 'Compartir… (Mail, WhatsApp, AirDrop)'}
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => abrirCon('whatsapp')} disabled={preparando}><MessageCircle className="h-4 w-4 mr-2" />WhatsApp</Button>
            <Button type="button" variant="outline" onClick={() => abrirCon('correo')} disabled={preparando}><Mail className="h-4 w-4 mr-2" />Correo</Button>
            {conArchivos && <Button type="button" variant="outline" onClick={() => archivos?.forEach(descargar)} disabled={preparando}><Download className="h-4 w-4 mr-2" />Descargar {formato === 'pdf' || !conFotos ? 'PDF' : 'JPEG'}</Button>}
            <Button type="button" variant="outline" onClick={copiarNota} className={cn(!conArchivos && 'col-span-2')}><Copy className="h-4 w-4 mr-2" />Copiar texto</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
