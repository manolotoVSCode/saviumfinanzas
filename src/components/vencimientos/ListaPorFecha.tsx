import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Switch } from '@/components/ui/switch';
import { CalendarCheck, Check, ChevronDown, ExternalLink, Pencil, Plus, Undo2 } from 'lucide-react';
import { diasHasta, finMesAnterior, formatFechaCorta, parseFechaLocal } from '@/lib/finance/fechas';
import type { FilaVencimiento, PagoHistorial } from '@/lib/finance/vencimientos/presentacion';
import { Transaction } from '@/types/finance';

interface Props {
  filas: FilaVencimiento[];
  transacciones: Map<string, Transaction>;
  formatCurrency: (n: number) => string;
  /** Solo el titular crea, edita y decide; los amigos solo desactivan lo detectado. */
  puedeEditar: boolean;
  onEditar: (f: FilaVencimiento) => void;
  onHecho: (f: FilaVencimiento) => void;
  onConvertir: (f: FilaVencimiento) => void;
  onAlternar: (f: FilaVencimiento) => void;
  onDeshacer: (f: FilaVencimiento, h: PagoHistorial) => void;
}

const cuando = (dias: number) => (dias === 0 ? 'hoy' : dias > 0 ? `en ${dias} ${dias === 1 ? 'día' : 'días'}` : `hace ${-dias} ${dias === -1 ? 'día' : 'días'}`);

const ETIQUETA: Record<FilaVencimiento['estado'], { texto: string; variante: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  proximo: { texto: 'Próximo', variante: 'secondary' },
  pendiente_importar: { texto: 'Pendiente de importar', variante: 'outline' },
  vencido: { texto: 'Vencido', variante: 'destructive' },
  por_confirmar: { texto: 'Por confirmar', variante: 'default' },
  sin_confirmar: { texto: 'Sin confirmar', variante: 'outline' },
  cubierto: { texto: 'Cubierto', variante: 'secondary' },
  inactivo: { texto: 'Inactivo', variante: 'outline' },
};

type Variante = 'default' | 'secondary' | 'destructive' | 'outline';

/**
 * Pagos y cobros se cierran solos con los movimientos importados, que van un mes por detrás:
 * la etiqueta dice qué se sabe de ellos, sin pedir que se marquen a mano.
 */
const etiquetaDe = (f: FilaVencimiento): { texto: string; variante: Variante } => {
  const clase = f.vencimiento?.clase;
  if (clase === 'pago' || clase === 'cobro') {
    const cobro = clase === 'cobro';
    switch (f.estado) {
      case 'pendiente_importar': return { texto: 'Fecha pasada · falta importar', variante: 'outline' };
      case 'vencido': return { texto: cobro ? 'No se ha cobrado' : 'No se ha pagado', variante: 'destructive' };
      case 'sin_confirmar': return { texto: cobro ? 'Sin cobro encontrado' : 'Sin pago encontrado', variante: 'outline' };
      case 'cubierto': return { texto: cobro ? 'Cobrado' : 'Pagado', variante: 'secondary' };
      default: break;
    }
  }
  return ETIQUETA[f.estado];
};

export const ListaPorFecha = ({ filas, transacciones, formatCurrency, puedeEditar, onEditar, onHecho, onConvertir, onAlternar, onDeshacer }: Props) => {
  const [abierta, setAbierta] = useState<string | null>(null);
  const corte = formatFechaCorta(finMesAnterior(new Date()));

  return (
    <div className="space-y-3">
      {filas.map(f => {
        const v = f.vencimiento;
        const etiqueta = etiquetaDe(f);
        const dias = diasHasta(f.fecha);
        const apagada = f.estado === 'inactivo' || f.estado === 'cubierto';
        const subtitulo = f.grupo
          ? `${f.grupo.categoryName} · ${f.grupo.subcategoryName} · detectado en tus movimientos`
          : [f.firme ? null : f.importe !== null && 'importe estimado', v?.proveedor].filter(Boolean).join(' · ');
        // Pagos y cobros se ven en los movimientos; solo documentos y mantenimientos se marcan a mano
        const seMarcaAMano = v?.clase === 'documento' || v?.clase === 'mantenimiento';
        const automatico = v?.clase === 'pago' || v?.clase === 'cobro';
        return (
          <Card key={f.id} className={apagada ? 'opacity-60' : f.estado === 'vencido' ? 'border-destructive/40' : ''}>
            <Collapsible open={abierta === f.id} onOpenChange={o => setAbierta(o ? f.id : null)}>
              <CardContent className="p-4 space-y-3">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-[12rem]">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{f.concepto}</p>
                      <Badge variant={etiqueta.variante} className="text-[10px]">{etiqueta.texto}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {formatFechaCorta(parseFechaLocal(f.fecha))}{!apagada && ` · ${cuando(dias)}`}
                    </p>
                    {subtitulo && <p className="text-xs text-muted-foreground mt-0.5">{subtitulo}</p>}
                    {automatico && f.estado === 'pendiente_importar' && (
                      <p className="text-xs text-muted-foreground mt-0.5">Tus movimientos llegan hasta el {corte}; se cerrará solo al importar el mes.</p>
                    )}
                    {automatico && f.estado === 'vencido' && (
                      <p className="text-xs text-muted-foreground mt-0.5">No hay {v?.clase === 'cobro' ? 'un cobro' : 'un pago'} que coincida en los movimientos importados hasta el {corte}.</p>
                    )}
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{f.importe !== null ? <>${formatCurrency(f.importe)} <span className="text-xs text-muted-foreground">{f.divisa}</span></> : <span className="text-sm text-muted-foreground font-normal">Sin importe</span>}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {v?.enlace && <Button asChild variant="outline" size="sm"><a href={v.enlace} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3.5 w-3.5 mr-1" />Ir al portal</a></Button>}
                  {puedeEditar && v && seMarcaAMano && f.ocurrencia && f.estado !== 'cubierto' && <Button variant="outline" size="sm" onClick={() => onHecho(f)}><Check className="h-3.5 w-3.5 mr-1" />Hecho</Button>}
                  {puedeEditar && v && <Button variant="ghost" size="sm" onClick={() => onEditar(f)}><Pencil className="h-3.5 w-3.5 mr-1" />Editar</Button>}
                  {puedeEditar && f.grupo && f.estado !== 'inactivo' && <Button variant="outline" size="sm" onClick={() => onConvertir(f)}><Plus className="h-3.5 w-3.5 mr-1" />Convertir en vencimiento</Button>}
                  {f.grupo && (
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch checked={f.estado !== 'inactivo'} onCheckedChange={() => onAlternar(f)} aria-label={`Seguir ${f.concepto}`} />Seguir
                    </label>
                  )}
                  {f.historial.length > 0 && (
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground">
                        Historial ({f.historial.length})<ChevronDown className={`h-4 w-4 ml-1 transition-transform ${abierta === f.id ? 'rotate-180' : ''}`} />
                      </Button>
                    </CollapsibleTrigger>
                  )}
                </div>

                <CollapsibleContent>
                  <ul className="border-t pt-3 space-y-2">
                    {f.historial.map((h, i) => {
                      const t = h.movimientoId ? transacciones.get(h.movimientoId) : undefined;
                      return (
                        <li key={i} className="flex items-center gap-3 text-sm">
                          <CalendarCheck className="h-4 w-4 text-primary shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="tabular-nums">{formatFechaCorta(t?.fecha ?? parseFechaLocal(h.fecha))}{f.grupo ? '' : ` · el del ${formatFechaCorta(parseFechaLocal(h.ocurrencia))}`}</p>
                            <p className="text-xs text-muted-foreground truncate">{t?.comentario ?? (f.grupo ? '' : 'Marcado a mano')}</p>
                          </div>
                          {h.importe !== null && <span className="tabular-nums font-medium">${formatCurrency(h.importe)}</span>}
                          {puedeEditar && v && <Button variant="ghost" size="sm" onClick={() => onDeshacer(f, h)}><Undo2 className="h-3.5 w-3.5 mr-1" />Deshacer</Button>}
                        </li>
                      );
                    })}
                  </ul>
                </CollapsibleContent>
              </CardContent>
            </Collapsible>
          </Card>
        );
      })}
    </div>
  );
};
