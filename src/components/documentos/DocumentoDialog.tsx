import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Crop, FileText, ImagePlus, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { descargarArchivo, type ArchivoEditor } from '@/hooks/useDocumentos';
import { DatoExtra, Documento, DocumentoNuevo, ORDEN_TIPOS, Persona, TipoDocumento, TIPOS } from '@/lib/documentos/tipos';
import { EncuadreDialog } from './EncuadreDialog';
import { cargarImagen, esPdf } from './imagen';
import { contarPaginas, paginasPdf } from './paginasPdf';
import { Miniatura } from './Miniatura';

interface Props {
  abierto: boolean;
  /** null = alta. */
  documento: Documento | null;
  personas: Persona[];
  personaInicial?: string;
  guardando: boolean;
  onGuardar: (id: string | null, datos: Omit<DocumentoNuevo, 'archivos'>, archivos: ArchivoEditor[]) => Promise<void>;
  onCerrar: () => void;
}

const vacio = (personaId: string): Omit<DocumentoNuevo, 'archivos'> => ({
  persona_id: personaId, tipo: 'pasaporte', nombre: null, numero: null, pais: 'México', emitido: null, vence: null,
  datos: [], notas: null, fijado: false,
});

/** Alta y edición de un documento: datos, números extra y fotos encuadradas (o PDF). */
export function DocumentoDialog({ abierto, documento, personas, personaInicial, guardando, onGuardar, onCerrar }: Props) {
  const { toast } = useToast();
  const [d, setD] = useState(() => vacio(personaInicial ?? personas[0]?.id ?? ''));
  const [archivos, setArchivos] = useState<ArchivoEditor[]>([]);
  /**
   * Cola del encuadre: las páginas por recortar (una foto, o cada página de un PDF), si sustituyen a un archivo
   * ya puesto (indice) o se añaden al final (null), y las que ya se recortaron.
   */
  const [cola, setCola] = useState<{ paginas: HTMLCanvasElement[]; actual: number; indice: number | null; hechas: Blob[]; completo: boolean } | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  /** En los tipos de solo número, la sección de fotos va plegada hasta que se pide. */
  const [conFotos, setConFotos] = useState(false);
  /** PDF recién elegido, a la espera de decidir: guardarlo completo o recortar sus páginas. */
  const [pdfPendiente, setPdfPendiente] = useState<{ archivo: File; hojas: number } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const primeraPersona = personas[0]?.id ?? '';

  // Solo al abrir: una recarga de la lista no debe borrar lo que se está escribiendo.
  useEffect(() => {
    if (!abierto) return;
    setPdfPendiente(null);
    if (documento) {
      const { id: _i, created_at: _c, archivos: a, ...resto } = documento;
      setD(resto);
      setArchivos(a.map(ruta => ({ clase: 'guardado', ruta })));
      setConFotos(a.length > 0);
    } else {
      setConFotos(false);
      setD(vacio(personaInicial ?? primeraPersona));
      setArchivos([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, documento?.id]);

  const info = TIPOS[d.tipo];
  const cambiar = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD(prev => ({ ...prev, [k]: v }));

  const cambiarTipo = (tipo: TipoDocumento) => setD(prev => ({
    ...prev,
    tipo,
    // Propone los datos extra del tipo nuevo si aún no hay ninguno con valor.
    datos: prev.datos.some(x => x.valor.trim()) ? prev.datos : TIPOS[tipo].datos.map(etiqueta => ({ etiqueta, valor: '' })),
  }));

  const cambiarDato = (i: number, campo: keyof DatoExtra, valor: string) =>
    cambiar('datos', d.datos.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)));

  /** Convierte un archivo en páginas para recortar: una foto es una página; un PDF, cada página con pdf.js. */
  const aPaginas = async (blob: Blob): Promise<HTMLCanvasElement[]> => {
    if (!esPdf(blob)) return [await cargarImagen(blob)];
    const { paginas, total } = await paginasPdf(blob);
    if (total > paginas.length) toast({ title: `El PDF tiene ${total} páginas`, description: `Se abren las primeras ${paginas.length}.` });
    return paginas;
  };

  const abrir = async (obtener: () => Promise<Blob>, indice: number | null, completo: boolean) => {
    setAbriendo(true);
    try {
      const paginas = await aPaginas(await obtener());
      setCola({ paginas, actual: 0, indice, hechas: [], completo });
    } catch (err) {
      toast({ title: 'No se pudo abrir el archivo', description: err instanceof Error ? err.message : undefined, variant: 'destructive' });
    } finally {
      setAbriendo(false);
    }
  };

  const elegirArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { toast({ title: 'El archivo pasa de 25 MB', variant: 'destructive' }); return; }
    if (!esPdf(f)) { void abrir(async () => f, null, false); return; }
    // Un PDF puede guardarse tal cual (actas, títulos) o recortarse página a página.
    setAbriendo(true);
    contarPaginas(f)
      .then(hojas => setPdfPendiente({ archivo: f, hojas }))
      .catch(err => toast({ title: 'No se pudo leer el PDF', description: err instanceof Error ? err.message : undefined, variant: 'destructive' }))
      .finally(() => setAbriendo(false));
  };

  /** Vuelve a recortar un archivo ya puesto; las páginas recortadas lo sustituyen en su lugar. */
  const recortar = (i: number) => {
    const a = archivos[i];
    void abrir(async () => (a.clase === 'nuevo' ? a.blob : descargarArchivo(a.ruta)), i, a.clase === 'nuevo' ? a.tipo === 'image/jpeg' : !a.ruta.endsWith('.pdf'));
  };

  /** Página recortada (blob) u omitida (null): pasa a la siguiente o, al terminar, guarda el resultado. */
  const siguiente = (blob: Blob | null, otraParte = false) => {
    if (!cola) return;
    const hechas = blob ? [...cola.hechas, blob] : cola.hechas;
    if (otraParte) { setCola({ ...cola, hechas }); return; }
    if (cola.actual + 1 < cola.paginas.length) { setCola({ ...cola, actual: cola.actual + 1, hechas }); return; }
    const nuevos: ArchivoEditor[] = hechas.map(b => ({ clase: 'nuevo', blob: b, tipo: 'image/jpeg' }));
    const i = cola.indice;
    // Al volver a recortar, si se omitieron todas las páginas, se conserva el archivo original.
    if (nuevos.length) setArchivos(a => (i === null ? [...a, ...nuevos] : [...a.slice(0, i), ...nuevos, ...a.slice(i + 1)]));
    setCola(null);
  };

  const mover = (i: number, delta: -1 | 1) => setArchivos(a => {
    const b = [...a];
    [b[i], b[i + delta]] = [b[i + delta], b[i]];
    return b;
  });

  const guardarPdfCompleto = () => {
    if (!pdfPendiente) return;
    setArchivos(a => [...a, { clase: 'nuevo', blob: pdfPendiente.archivo, tipo: 'application/pdf' }]);
    setPdfPendiente(null);
  };
  const recortarPdf = () => {
    if (!pdfPendiente) return;
    const f = pdfPendiente.archivo;
    setPdfPendiente(null);
    void abrir(async () => f, null, false);
  };

  const guardar = async () => {
    if (!d.persona_id) { toast({ title: 'Elige de quién es', variant: 'destructive' }); return; }
    if (d.emitido && d.vence && d.emitido > d.vence) { toast({ title: 'La expedición es posterior al vencimiento', variant: 'destructive' }); return; }
    await onGuardar(documento?.id ?? null, d, archivos);
    onCerrar();
  };

  return (
    <>
      <Dialog open={abierto && !cola} onOpenChange={a => !a && onCerrar()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{documento ? 'Editar documento' : 'Nuevo documento'}</DialogTitle>
            <DialogDescription>{d.tipo === 'cuenta_bancaria' ? 'Solo tú lo ves. Guarda aquí lo que das para recibir dinero; nunca tarjetas, NIP ni claves de acceso.' : 'Solo tú lo ves. Las fotos se guardan en un espacio privado de tu cuenta.'}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>De quién</Label>
              <Select value={d.persona_id} onValueChange={v => cambiar('persona_id', v)}>
                <SelectTrigger><SelectValue placeholder="Elige una persona" /></SelectTrigger>
                <SelectContent>{personas.map(p => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={d.tipo} onValueChange={v => cambiarTipo(v as TipoDocumento)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ORDEN_TIPOS.map(t => <SelectItem key={t} value={t}>{TIPOS[t].titulo}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="doc-numero">{info.numero}</Label>
              <Input id="doc-numero" value={d.numero ?? ''} onChange={e => cambiar('numero', e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="doc-nombre">Nombre <span className="text-muted-foreground font-normal">(opcional)</span></Label>
              <Input id="doc-nombre" value={d.nombre ?? ''} onChange={e => cambiar('nombre', e.target.value)} placeholder={info.pistaNombre ?? info.titulo} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="doc-pais">País</Label>
              <Input id="doc-pais" value={d.pais ?? ''} onChange={e => cambiar('pais', e.target.value)} />
            </div>
            {(info.avisoDias > 0 || d.emitido || d.vence) && <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="doc-emitido">Expedición</Label>
                <Input id="doc-emitido" type="date" value={d.emitido ?? ''} onChange={e => cambiar('emitido', e.target.value || null)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-vence">Vencimiento</Label>
                <Input id="doc-vence" type="date" value={d.vence ?? ''} onChange={e => cambiar('vence', e.target.value || null)} />
              </div>
            </div>}
          </div>

          <div className="space-y-2">
            <Label>Otros números</Label>
            {d.datos.map((x, i) => (
              <div key={i} className="flex gap-2">
                <Input aria-label="Qué es" placeholder="Qué es (p. ej. CIC)" value={x.etiqueta} onChange={e => cambiarDato(i, 'etiqueta', e.target.value)} className="w-2/5" />
                <Input aria-label="Valor" placeholder="Valor" value={x.valor} onChange={e => cambiarDato(i, 'valor', e.target.value)} autoComplete="off" spellCheck={false} />
                <Button type="button" variant="ghost" size="icon" aria-label="Quitar" onClick={() => cambiar('datos', d.datos.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => cambiar('datos', [...d.datos, { etiqueta: '', valor: '' }])}>
              <Plus className="h-4 w-4 mr-1" />Añadir número
            </Button>
          </div>

          {info.sinArchivo && !conFotos && archivos.length === 0 ? (
            <Button type="button" variant="ghost" size="sm" className="-ml-2 justify-self-start text-muted-foreground" onClick={() => setConFotos(true)}>
              <ImagePlus className="h-4 w-4 mr-1.5" />Añadir foto o PDF (opcional)
            </Button>
          ) : <div className="space-y-2">
            <Label>Fotos o PDF (las fotos se recortan; un PDF puede guardarse completo) {info.sinArchivo && <span className="text-muted-foreground font-normal">(opcional en este tipo)</span>}</Label>
            {pdfPendiente && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3">
                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{pdfPendiente.archivo.name}</span>
                  <span className="text-muted-foreground"> · {pdfPendiente.hojas} hoja{pdfPendiente.hojas === 1 ? '' : 's'}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant={info.pdfCompleto || pdfPendiente.hojas > 2 ? 'default' : 'outline'} onClick={guardarPdfCompleto}>Guardar el PDF completo</Button>
                  <Button type="button" size="sm" variant={info.pdfCompleto || pdfPendiente.hojas > 2 ? 'outline' : 'default'} onClick={recortarPdf}>Recortar páginas</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setPdfPendiente(null)}>Cancelar</Button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {archivos.map((a, i) => (
                <div key={a.clase === 'guardado' ? a.ruta : i} className="relative">
                  <Miniatura ruta={a.clase === 'guardado' ? a.ruta : undefined} blob={a.clase === 'nuevo' ? a.blob : undefined} className="h-24 w-36" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-background/80 p-0.5">
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Mover antes" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowLeft className="h-3 w-3" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Recortar" title="Recortar" disabled={abriendo} onClick={() => recortar(i)}><Crop className="h-3 w-3" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Quitar" onClick={() => setArchivos(arr => arr.filter((_, j) => j !== i))}><X className="h-3 w-3" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" aria-label="Mover después" disabled={i === archivos.length - 1} onClick={() => mover(i, 1)}><ArrowRight className="h-3 w-3" /></Button>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => entrada.current?.click()} disabled={abriendo || !!pdfPendiente}
                className="h-24 w-36 rounded-md border-2 border-dashed flex flex-col items-center justify-center gap-1 text-sm text-muted-foreground hover:border-primary hover:text-foreground">
                <ImagePlus className="h-5 w-5" />
                {abriendo ? 'Abriendo…' : archivos.length === 0 ? 'Frente o página' : 'Reverso u otra'}
              </button>
              <input ref={entrada} type="file" accept="image/*,application/pdf" className="hidden" onChange={elegirArchivo} />
            </div>
          </div>}

          <div className="space-y-1.5">
            <Label htmlFor="doc-notas">Notas</Label>
            <Textarea id="doc-notas" rows={2} value={d.notas ?? ''} onChange={e => cambiar('notas', e.target.value)} placeholder="Dónde está el original, a quién llamar, etc." />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={d.fijado} onCheckedChange={v => cambiar('fijado', v)} />
            Fijar arriba, antes que los demás de su grupo
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="button" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EncuadreDialog
        origen={cola?.paginas[cola.actual] ?? null}
        formatoInicial={info.formato}
        completo={cola?.completo}
        pagina={cola && cola.paginas.length > 1 ? { actual: cola.actual + 1, total: cola.paginas.length } : undefined}
        onCancelar={() => (cola && cola.paginas.length > 1 ? siguiente(null) : setCola(null))}
        onListo={siguiente}
      />
    </>
  );
}
