import { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Maximize } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Cuadro, cuadroInicial, detectarCuadro, enderezarSinBloquear, tamanoSalida } from '@/lib/documentos/encuadre';
import { Formato, FORMATOS } from '@/lib/documentos/tipos';
import { aCanvas, aJpeg, girar } from './imagen';

interface Props {
  /** Foto ya cargada en un canvas; null = cerrado. */
  origen: HTMLCanvasElement | null;
  formatoInicial: Formato;
  /** Al volver a recortar una foto ya encuadrada, las esquinas empiezan en los bordes de la imagen. */
  completo?: boolean;
  /** Al recortar un PDF de varias páginas: cuál es esta. Cancelar omite la página. */
  pagina?: { actual: number; total: number };
  /** `otraParte`: después de este recorte se marca otra zona de la misma imagen (frente y reverso en una hoja). */
  onListo: (jpeg: Blob, otraParte: boolean) => void;
  onCancelar: () => void;
}

/** Tamaño en pantalla: cabe en el diálogo (680 px) y en el 60 % del alto de la ventana, sin deformar. */
const tamanoVista = (c: HTMLCanvasElement) => {
  const escala = Math.min(680 / c.width, (window.innerHeight * 0.6) / c.height);
  return { width: Math.round(c.width * escala), height: Math.round(c.height * escala) };
};

const OPCIONES: { valor: Formato; titulo: string }[] = [
  { valor: 'tarjeta', titulo: FORMATOS.tarjeta.titulo },
  { valor: 'pasaporte', titulo: FORMATOS.pasaporte.titulo },
  { valor: 'carta', titulo: FORMATOS.carta.titulo },
  { valor: 'libre', titulo: 'Libre' },
];

/**
 * Encuadre: se arrastran las cuatro esquinas sobre los bordes del documento y se endereza
 * con la proporción elegida (tarjeta, pasaporte u hoja). También gira la foto.
 */
export function EncuadreDialog({ origen, formatoInicial, completo = false, pagina, onListo, onCancelar }: Props) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [url, setUrl] = useState<string>('');
  const [cuadro, setCuadro] = useState<Cuadro | null>(null);
  const [formato, setFormato] = useState<Formato>(formatoInicial);
  const [arrastre, setArrastre] = useState<number | null>(null);
  const [procesando, setProcesando] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  const bordes = (c: HTMLCanvasElement): Cuadro => [{ x: 0, y: 0 }, { x: c.width, y: 0 }, { x: c.width, y: c.height }, { x: 0, y: c.height }];

  /** Bordes del documento buscados en una copia de ~300 px; si no está claro, el marco de siempre. */
  const propuesto = (c: HTMLCanvasElement): Cuadro => {
    const escala = Math.max(1, Math.max(c.width, c.height) / 300);
    const p = document.createElement('canvas');
    p.width = Math.round(c.width / escala);
    p.height = Math.round(c.height / escala);
    const ctx = p.getContext('2d')!;
    ctx.drawImage(c, 0, 0, p.width, p.height);
    return detectarCuadro(ctx.getImageData(0, 0, p.width, p.height), escala) ?? cuadroInicial(c.width, c.height);
  };

  const usar = (c: HTMLCanvasElement, enBordes: boolean) => {
    setCanvas(c);
    setUrl(c.toDataURL('image/jpeg', 0.8));
    setCuadro(enBordes ? bordes(c) : propuesto(c));
  };

  useEffect(() => {
    if (origen) { usar(origen, completo); setFormato(completo ? 'libre' : formatoInicial); }
    else { setCanvas(null); setCuadro(null); }
  }, [origen, formatoInicial, completo]);

  // Coordenadas del puntero en píxeles de la imagen.
  const enImagen = (e: React.PointerEvent) => {
    const r = caja.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas!.width, ((e.clientX - r.left) / r.width) * canvas!.width)),
      y: Math.max(0, Math.min(canvas!.height, ((e.clientY - r.top) / r.height) * canvas!.height)),
    };
  };

  const mover = (e: React.PointerEvent) => {
    if (arrastre === null || !cuadro) return;
    const p = enImagen(e);
    setCuadro(cuadro.map((q, i) => (i === arrastre ? p : q)) as Cuadro);
  };

  const confirmar = async (otraParte = false) => {
    if (!canvas || !cuadro) return;
    setProcesando(true);
    try {
      // Cede un fotograma para que se vea «Enderezando…» antes del cálculo.
      await new Promise(r => requestAnimationFrame(() => r(null)));
      const proporcion = formato === 'libre' ? null : FORMATOS[formato].ancho / FORMATOS[formato].alto;
      const { ancho, alto } = tamanoSalida(cuadro, proporcion);
      const datos = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      onListo(await aJpeg(aCanvas(await enderezarSinBloquear(datos, cuadro, ancho, alto))), otraParte);
      if (otraParte) setCuadro(cuadroInicial(canvas.width, canvas.height));
    } finally {
      setProcesando(false);
    }
  };

  const completa = () => canvas && setCuadro(bordes(canvas));

  const puntos = cuadro && canvas ? cuadro.map(p => `${(p.x / canvas.width) * 100},${(p.y / canvas.height) * 100}`).join(' ') : '';

  return (
    <Dialog open={!!origen} onOpenChange={abierto => !abierto && onCancelar()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Recortar{pagina ? ` · página ${pagina.actual} de ${pagina.total}` : ''}</DialogTitle>
          <DialogDescription>Ya marqué dónde parece estar el documento. Si el recuadro está bien, pulsa «Usar así»; si no, arrastra las esquinas. Para guardar la foto sin recortar, usa el botón de foto completa.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Formato" className="inline-flex rounded-lg bg-muted p-1 gap-1">
            {OPCIONES.map(o => (
              <button key={o.valor} type="button" role="radio" aria-checked={formato === o.valor} onClick={() => setFormato(o.valor)}
                className={cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  formato === o.valor ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {o.titulo}
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-1">
            <Button type="button" variant="outline" size="icon" aria-label="Girar a la izquierda" onClick={() => canvas && usar(girar(canvas, -1), completo)}><RotateCcw className="h-4 w-4" /></Button>
            <Button type="button" variant="outline" size="icon" aria-label="Girar a la derecha" onClick={() => canvas && usar(girar(canvas, 1), completo)}><RotateCw className="h-4 w-4" /></Button>
            <Button type="button" variant="outline" size="icon" aria-label="Usar la foto completa" title="Usar la foto completa" onClick={completa}><Maximize className="h-4 w-4" /></Button>
          </div>
        </div>

        {canvas && cuadro && (
          <div className="flex justify-center bg-muted/40 rounded-lg p-3">
            <div
              ref={caja}
              className="relative touch-none select-none"
              style={tamanoVista(canvas)}
              onPointerMove={mover}
              onPointerUp={() => setArrastre(null)}
              onPointerLeave={() => setArrastre(null)}
            >
              <img src={url} alt="Foto a encuadrar" className="absolute inset-0 h-full w-full" draggable={false} />
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polygon points={puntos} fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary))" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2 }} />
              </svg>
              {cuadro.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={['Esquina superior izquierda', 'Esquina superior derecha', 'Esquina inferior derecha', 'Esquina inferior izquierda'][i]}
                  onPointerDown={e => { e.preventDefault(); (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); setArrastre(i); }}
                  className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background/90 shadow cursor-grab active:cursor-grabbing"
                  style={{ left: `${(p.x / canvas.width) * 100}%`, top: `${(p.y / canvas.height) * 100}%` }}
                />
              ))}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancelar}>{pagina ? 'Omitir esta página' : 'Cancelar'}</Button>
          <Button type="button" variant="outline" onClick={() => confirmar(true)} disabled={procesando} title="Por ejemplo, frente y reverso en la misma foto">Usar y marcar otra parte</Button>
          <Button type="button" onClick={() => confirmar()} disabled={procesando}>{procesando ? 'Recortando…' : pagina && pagina.actual < pagina.total ? 'Usar así y seguir' : 'Usar así'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
