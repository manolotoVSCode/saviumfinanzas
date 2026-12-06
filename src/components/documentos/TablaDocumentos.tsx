import { useMemo, useState } from 'react';
import { ArrowDownUp, Check, Copy, Eye, Pencil, Pin, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { categoriaDe, Documento, TIPOS, tituloDocumento } from '@/lib/documentos/tipos';
import { ESTILO_CATEGORIA, EstadoVigencia } from './TarjetaDocumento';
import { Miniatura } from './Miniatura';

function CopiarCelda({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button type="button" title={`Copiar ${etiqueta}`} aria-label={`Copiar ${etiqueta}: ${valor}`}
      onClick={async () => { await navigator.clipboard.writeText(valor); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}
      className="group/c inline-flex max-w-full items-center gap-1.5 rounded px-1 -mx-1 font-mono text-sm hover:bg-primary/5">
      <span className="truncate">{valor}</span>
      {copiado ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        : <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 group-hover/c:opacity-100" aria-hidden />}
    </button>
  );
}

interface Props {
  docs: Documento[];
  hoy: Date;
  modoSeleccion: boolean;
  seleccion: Set<string>;
  onSeleccionar: (id: string, v: boolean) => void;
  onVer: (doc: Documento) => void;
  onEditar: (doc: Documento) => void;
  onCompartir: (doc: Documento) => void;
}

/** Los documentos de una persona como tabla: una fila cada uno, ordenable por vencimiento. */
export function TablaDocumentos({ docs, hoy, modoSeleccion, seleccion, onSeleccionar, onVer, onEditar, onCompartir }: Props) {
  const [porVence, setPorVence] = useState(false);
  const filas = useMemo(
    () => (porVence ? [...docs].sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999')) : docs),
    [docs, porVence],
  );
  return (
    <div className="rounded-2xl border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {modoSeleccion && <TableHead className="w-10" />}
            <TableHead>Documento</TableHead>
            <TableHead>Número</TableHead>
            <TableHead className="hidden lg:table-cell">País</TableHead>
            <TableHead>
              <button type="button" onClick={() => setPorVence(v => !v)} aria-pressed={porVence}
                className={cn('inline-flex items-center gap-1 hover:text-foreground', porVence && 'text-foreground')}>
                Vence <ArrowDownUp className="h-3.5 w-3.5" aria-hidden />
              </button>
            </TableHead>
            <TableHead className="w-20">Archivo</TableHead>
            <TableHead className="w-28"><span className="sr-only">Acciones</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map(d => {
            const { Icono, icono } = ESTILO_CATEGORIA[categoriaDe(d.tipo)];
            const extra = d.datos.find(x => x.valor);
            return (
              <TableRow key={d.id} data-state={seleccion.has(d.id) ? 'selected' : undefined}>
                {modoSeleccion && (
                  <TableCell><Checkbox checked={seleccion.has(d.id)} onCheckedChange={v => onSeleccionar(d.id, v === true)} aria-label={`Seleccionar ${tituloDocumento(d)}`} /></TableCell>
                )}
                <TableCell>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', icono)}><Icono className="h-4 w-4" aria-hidden /></span>
                    <span className="font-medium truncate">{tituloDocumento(d)}</span>
                    {d.fijado && <Pin className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Fijado arriba" />}
                  </div>
                </TableCell>
                <TableCell className="max-w-[16rem]">
                  {d.numero ? <CopiarCelda valor={d.numero} etiqueta={TIPOS[d.tipo].numero} />
                    : extra ? <CopiarCelda valor={extra.valor} etiqueta={extra.etiqueta} /> : null}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground">{d.pais}</TableCell>
                <TableCell><EstadoVigencia vence={d.vence} tipo={d.tipo} hoy={hoy} /></TableCell>
                <TableCell>
                  {d.archivos.length > 0 && <Miniatura ruta={d.archivos[0]} className="h-8 w-12 rounded" onClick={() => onVer(d)} />}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    {d.archivos.length > 0 && <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Ver documento" title="Ver documento" onClick={() => onVer(d)}><Eye className="h-3.5 w-3.5" /></Button>}
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Editar" title="Editar" onClick={() => onEditar(d)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Compartir" title="Compartir" onClick={() => onCompartir(d)}><Share2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
