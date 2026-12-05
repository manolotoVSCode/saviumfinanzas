import { useState } from 'react';
import { Check, Copy, Banknote, HeartPulse, IdCard, ImagePlus, Landmark, MoreHorizontal, Pencil, Pin, PinOff, Plane, Share2, Trash2, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { fechaCorta } from '@/lib/documentos/nota';
import { aFecha, estadoVigencia, textoVigencia } from '@/lib/documentos/vigencia';
import { Categoria, categoriaDe, Documento, TIPOS, tituloDocumento } from '@/lib/documentos/tipos';
import { CopiarNumero } from './CopiarNumero';
import { Miniatura } from './Miniatura';

interface Props {
  doc: Documento;
  hoy: Date;
  seleccionado: boolean;
  /** Hay algo seleccionado: las casillas se ven siempre, no solo al pasar el ratón. */
  modoSeleccion: boolean;
  onSeleccionar: (v: boolean) => void;
  onVer: (ruta: string) => void;
  onEditar: () => void;
  onCompartir: () => void;
  onFijar: () => void;
  onBorrar: () => void;
}

/** Color e icono de cada familia de documentos. Clases completas para que Tailwind las conserve. */
export const ESTILO_CATEGORIA: Record<Categoria, { Icono: typeof IdCard; banda: string; icono: string }> = {
  identidad: { Icono: IdCard, banda: 'bg-emerald-500', icono: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  viaje: { Icono: Plane, banda: 'bg-sky-500', icono: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  oficial: { Icono: Landmark, banda: 'bg-amber-500', icono: 'bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  salud: { Icono: HeartPulse, banda: 'bg-rose-500', icono: 'bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  banca: { Icono: Banknote, banda: 'bg-violet-500', icono: 'bg-violet-500/10 text-violet-700 dark:text-violet-300' },
  otro: { Icono: FileText, banda: 'bg-slate-400', icono: 'bg-slate-500/10 text-slate-700 dark:text-slate-300' },
};

export function EstadoVigencia({ vence, tipo, hoy }: Pick<Documento, 'vence' | 'tipo'> & { hoy: Date }) {
  if (!vence) return null;
  const e = estadoVigencia({ vence, tipo }, hoy);
  return (
    <Badge variant="outline" className={cn(
      'font-normal whitespace-nowrap',
      e === 'vencido' && 'border-destructive text-destructive',
      e === 'por_vencer' && 'border-amber-500 text-amber-600 dark:text-amber-400',
    )} title={`Vence el ${fechaCorta(vence)}`}>
      {textoVigencia(vence, hoy)}
    </Badge>
  );
}

/** Barra de vida del documento: de la expedición al vencimiento. Solo si se conocen las dos fechas. */
function BarraVigencia({ doc, hoy }: { doc: Documento; hoy: Date }) {
  if (!doc.emitido || !doc.vence) return null;
  const inicio = aFecha(doc.emitido).getTime();
  const fin = aFecha(doc.vence).getTime();
  const avance = Math.max(0, Math.min(1, (hoy.getTime() - inicio) / Math.max(1, fin - inicio)));
  const e = estadoVigencia(doc, hoy);
  return (
    <div className="space-y-1" title={`Expedido el ${fechaCorta(doc.emitido)} · vence el ${fechaCorta(doc.vence)}`}>
      <div className="h-1 rounded-full bg-muted overflow-hidden" role="meter" aria-label="Vigencia consumida" aria-valuenow={Math.round(avance * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn('h-full rounded-full', e === 'vencido' ? 'bg-destructive' : e === 'por_vencer' ? 'bg-amber-500' : 'bg-primary/60')} style={{ width: `${avance * 100}%` }} />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>{fechaCorta(doc.emitido)}</span>
        <span>{fechaCorta(doc.vence)}</span>
      </div>
    </div>
  );
}

/** El número principal, grande: es lo que más se copia. Un clic lo copia. */
function NumeroPrincipal({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(valor);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <button type="button" onClick={copiar} aria-label={`Copiar ${etiqueta}: ${valor}`} title={`Copiar ${etiqueta}`}
      className={cn('group/num -mx-1.5 flex max-w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-primary/5', copiado && 'bg-primary/10')}>
      <span className="min-w-0">
        <span className="block text-[11px] leading-tight text-muted-foreground truncate">{etiqueta}</span>
        <span className="block font-mono text-lg font-semibold leading-snug tracking-wide truncate">{valor}</span>
      </span>
      {copiado
        ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        : <Copy className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/num:opacity-100 group-focus-visible/num:opacity-100" aria-hidden />}
      <span className="sr-only" aria-live="polite">{copiado ? 'Copiado' : ''}</span>
    </button>
  );
}

/**
 * Un documento como una tarjeta física: banda de color por familia, número principal grande para copiar,
 * foto a la derecha y la vida del documento abajo. Clic en la tarjeta: editar.
 */
export function TarjetaDocumento({ doc, hoy, seleccionado, modoSeleccion, onSeleccionar, onVer, onEditar, onCompartir, onFijar, onBorrar }: Props) {
  const info = TIPOS[doc.tipo];
  const { Icono, banda, icono } = ESTILO_CATEGORIA[categoriaDe(doc.tipo)];
  const extras = doc.datos.filter(d => d.valor);
  const pideFoto = doc.archivos.length === 0 && !info.sinArchivo;
  const casilla = (
    <span className={cn('absolute inset-0 flex items-center justify-center transition-opacity', (modoSeleccion || seleccionado) ? 'opacity-100' : 'opacity-0 group-hover/tarjeta:opacity-100 focus-within:opacity-100')}>
      <Checkbox checked={seleccionado} onCheckedChange={v => onSeleccionar(v === true)} aria-label={`Seleccionar ${tituloDocumento(doc)} para compartir`} />
    </span>
  );
  // En modo selección, un clic en la tarjeta (fuera de botones) la marca o desmarca.
  const alClic = modoSeleccion ? (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [role="checkbox"]')) return;
    onSeleccionar(!seleccionado);
  } : undefined;
  const marca = (tam: string) => (
    <div className="relative shrink-0">
      <span className={cn('flex items-center justify-center rounded-xl transition-opacity', tam, icono, (modoSeleccion || seleccionado) ? 'opacity-0' : 'group-hover/tarjeta:opacity-0')}>
        <Icono className="h-[18px] w-[18px]" aria-hidden />
      </span>
      {casilla}
    </div>
  );
  const menu = (
    // modal={false}: un menú modal que abre otro diálogo puede dejar la página sin responder a clics (Radix).
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Más acciones"><MoreHorizontal className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onFijar}>
          {doc.fijado ? <><PinOff className="h-4 w-4 mr-2" />Desfijar</> : <><Pin className="h-4 w-4 mr-2" />Fijar arriba</>}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onBorrar} className="text-destructive focus:text-destructive"><Trash2 className="h-4 w-4 mr-2" />Borrar</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  // Solo número (ESTA, CURP, cuentas…): una ficha compacta, sin hueco de foto ni pie de acciones.
  if (info.sinArchivo && doc.archivos.length === 0) {
    return (
      <article onClick={alClic} aria-label={tituloDocumento(doc)}
        className={cn('group/tarjeta relative flex gap-3', modoSeleccion && 'cursor-pointer', 'overflow-hidden rounded-2xl border bg-card p-3 pl-4 shadow-sm transition-shadow hover:shadow-md', seleccionado && 'ring-2 ring-primary')}>
        <span className={cn('absolute inset-y-0 left-0 w-1', banda)} aria-hidden />
        {marca('h-9 w-9')}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="font-semibold leading-tight truncate">{tituloDocumento(doc)}</h3>
                {doc.fijado && <Pin className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Fijado arriba" />}
              </div>
              {(doc.pais || doc.vence) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  {doc.pais && <span className="text-xs text-muted-foreground truncate">{doc.pais}</span>}
                  <EstadoVigencia vence={doc.vence} tipo={doc.tipo} hoy={hoy} />
                </div>
              )}
            </div>
            <div className="-mr-1 -mt-1 flex shrink-0">
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Editar" title="Editar" onClick={onEditar}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Compartir" title="Compartir" onClick={onCompartir}><Share2 className="h-3.5 w-3.5" /></Button>
              {menu}
            </div>
          </div>
          {doc.numero ? <NumeroPrincipal etiqueta={info.numero} valor={doc.numero} /> : !extras.length && <p className="text-sm text-muted-foreground">Sin número</p>}
          {extras.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {extras.map((n, i) => <CopiarNumero key={i} etiqueta={n.etiqueta} valor={n.valor} className="max-w-full" />)}
            </div>
          )}
          {doc.notas && <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-2">{doc.notas}</p>}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={alClic}
      className={cn('group/tarjeta relative', modoSeleccion && 'cursor-pointer', 'overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md',
        seleccionado && 'ring-2 ring-primary')}
      aria-label={tituloDocumento(doc)}
    >
      <div className={cn('h-1.5', banda)} aria-hidden />
      <div className="p-4 space-y-3">
        <header className="flex items-start gap-3">
          {marca('h-9 w-9')}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="font-semibold leading-tight truncate">{tituloDocumento(doc)}</h3>
              {doc.fijado && <Pin className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Fijado arriba" />}
            </div>
            <p className="text-xs text-muted-foreground truncate">{doc.pais || info.titulo}{doc.emitido && !doc.vence ? `, expedido el ${fechaCorta(doc.emitido)}` : ''}</p>
          </div>
          <EstadoVigencia vence={doc.vence} tipo={doc.tipo} hoy={hoy} />
        </header>

        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {doc.numero
              ? <NumeroPrincipal etiqueta={info.numero} valor={doc.numero} />
              : <p className="text-sm text-muted-foreground">Sin número</p>}
          </div>
          {doc.archivos.length > 0 ? (
            <div className="relative shrink-0">
              <Miniatura ruta={doc.archivos[0]} className="h-16 w-24 rounded-lg" onClick={() => onVer(doc.archivos[0])} />
              {doc.archivos.length > 1 && (
                <button type="button" onClick={() => onVer(doc.archivos[1])} className="absolute -bottom-1.5 -right-1.5 rounded-full border bg-background px-1.5 text-[11px] font-medium shadow-sm hover:bg-muted" aria-label="Ver la siguiente foto">
                  +{doc.archivos.length - 1}
                </button>
              )}
            </div>
          ) : pideFoto && (
            <button type="button" onClick={onEditar}
              className="flex h-16 w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed text-[11px] text-muted-foreground hover:border-primary hover:text-foreground">
              <ImagePlus className="h-4 w-4" aria-hidden />Añadir foto
            </button>
          )}
        </div>

        {extras.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {extras.map((n, i) => <CopiarNumero key={i} etiqueta={n.etiqueta} valor={n.valor} className="max-w-full" />)}
          </div>
        )}

        <BarraVigencia doc={doc} hoy={hoy} />

        {doc.notas && <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-2">{doc.notas}</p>}

        <footer className="flex items-center gap-1 border-t pt-2 -mb-1">
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2" onClick={onEditar}><Pencil className="h-3.5 w-3.5 mr-1.5" />Editar</Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2" onClick={onCompartir}><Share2 className="h-3.5 w-3.5 mr-1.5" />Compartir</Button>
          <div className="ml-auto">{menu}</div>
        </footer>
      </div>
    </article>
  );
}
