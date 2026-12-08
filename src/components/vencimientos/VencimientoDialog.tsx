import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { X } from 'lucide-react';
import { toFechaISO } from '@/lib/finance/fechas';
import type { VencimientoNuevo } from '@/hooks/useVencimientos';
import { Category } from '@/types/finance';

const CLASES = { pago: 'Pago', documento: 'Documento o garantía', cobro: 'Cobro' } as const;
const TIPOS: Record<keyof typeof CLASES, [string, string][]> = {
  pago: [['seguro', 'Seguro'], ['tenencia', 'Tenencia o refrendo'], ['verificacion', 'Verificación'], ['predial', 'Predial'], ['otro', 'Otro']],
  documento: [['contrato', 'Contrato'], ['licencia', 'Licencia'], ['circulacion', 'Tarjeta de circulación'], ['pasaporte', 'Pasaporte'], ['visa', 'Visa'], ['garantia', 'Garantía'], ['otro', 'Otro']],
  cobro: [['renta', 'Renta'], ['otro', 'Otro']],
};
const PERIODOS: [string, string][] = [['0', 'No se repite'], ['1', 'Cada mes'], ['2', 'Cada 2 meses'], ['3', 'Cada 3 meses'], ['6', 'Cada 6 meses'], ['12', 'Cada año'], ['24', 'Cada 2 años'], ['36', 'Cada 3 años']];

export const vencimientoVacio = (divisa: string): VencimientoNuevo => ({
  activo_id: null, clase: 'pago', tipo: 'otro', concepto: '', ancla: 'fija', fecha: toFechaISO(new Date()), cada_meses: 12, cada_km: null, ultimo_km: null,
  cita: null, importe: null, importe_de: null, divisa, categoria_ids: [], texto: null, sumar_texto: null, proveedor: null, pronto_pago: null, pronto_pago_de: null,
  avisos: [60, 30, 15, 3], enlace: null, activa: true,
});

interface Props {
  inicial: VencimientoNuevo;
  /** Ocurrencia a la que se refieren el importe firme y el pronto pago. */
  siguiente: string | null;
  editando: boolean;
  categorias: Category[];
  guardando: boolean;
  onCancelar: () => void;
  onGuardar: (v: VencimientoNuevo) => void;
  onBorrar?: () => void;
}

const leerAvisos = (s: string): number[] | null => {
  const partes = s.split(/[\s,;]+/).filter(Boolean).map(Number);
  return partes.every(n => Number.isInteger(n) && n > 0) ? [...new Set(partes)].sort((a, b) => b - a) : null;
};

export const VencimientoDialog = ({ inicial, siguiente, editando, categorias, guardando, onCancelar, onGuardar, onBorrar }: Props) => {
  const [v, setV] = useState(inicial);
  const [importe, setImporte] = useState(inicial.importe?.toString() ?? '');
  const [firme, setFirme] = useState(inicial.importe_de !== null && inicial.importe_de === siguiente);
  const [avisos, setAvisos] = useState(inicial.avisos.join(', '));
  const [error, setError] = useState<string | null>(null);
  const poner = (c: Partial<VencimientoNuevo>) => setV(p => ({ ...p, ...c }));

  const clase = (v.clase in CLASES ? v.clase : 'pago') as keyof typeof CLASES;
  const conMovimientos = clase !== 'documento';
  const elegibles = categorias
    .filter(c => (clase === 'cobro' ? c.tipo === 'Ingreso' : c.tipo === 'Gastos') && !c.archivada && !v.categoria_ids.includes(c.id))
    .sort((a, b) => `${a.categoria} ${a.subcategoria}`.localeCompare(`${b.categoria} ${b.subcategoria}`, 'es'));
  const nombre = (id: string) => { const c = categorias.find(x => x.id === id); return c ? `${c.categoria} · ${c.subcategoria}` : 'Subcategoría borrada'; };

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const lista = leerAvisos(avisos);
    const n = importe.trim() === '' ? null : Number(importe);
    const enlace = v.enlace?.trim() || null;
    if (!v.concepto.trim() || !v.fecha) return setError('Faltan el concepto o la fecha.');
    if (n !== null && !(n >= 0)) return setError('El importe no es válido.');
    if (lista === null) return setError('Los avisos son días enteros mayores que cero, separados por comas.');
    if (enlace && !enlace.startsWith('https://')) return setError('El enlace debe empezar por https://');
    const referencia = editando ? siguiente ?? v.fecha : v.fecha;
    onGuardar({
      ...v, clase, concepto: v.concepto.trim(), importe: n, importe_de: n !== null && firme ? referencia : null, avisos: lista, enlace,
      texto: conMovimientos ? v.texto?.trim() || null : null,
      sumar_texto: clase === 'pago' && v.ancla === 'fija' ? v.sumar_texto?.trim() || null : null, categoria_ids: conMovimientos ? v.categoria_ids : [],
      pronto_pago: clase === 'pago' ? v.pronto_pago : null, pronto_pago_de: clase === 'pago' && v.pronto_pago ? (v.pronto_pago === inicial.pronto_pago ? inicial.pronto_pago_de : null) ?? referencia : null,
    });
  };

  return (
    <Dialog open onOpenChange={o => !o && onCancelar()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar vencimiento' : 'Nuevo vencimiento'}</DialogTitle>
          <DialogDescription>Savium avisa antes y lo cierra solo cuando reconoce el pago en tus movimientos.</DialogDescription>
        </DialogHeader>
        <form onSubmit={guardar} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="venc-concepto">Concepto</Label>
            <Input id="venc-concepto" value={v.concepto} maxLength={200} onChange={e => poner({ concepto: e.target.value })} placeholder="Ej.: Seguro del coche" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Clase</Label>
              <Select value={clase} onValueChange={x => poner({ clase: x as keyof typeof CLASES, tipo: 'otro', categoria_ids: [] })}>
                <SelectTrigger aria-label="Clase"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(CLASES).map(([k, t]) => <SelectItem key={k} value={k}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={TIPOS[clase].some(([k]) => k === v.tipo) ? v.tipo : 'otro'} onValueChange={x => poner({ tipo: x })}>
                <SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS[clase].map(([k, t]) => <SelectItem key={k} value={k}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venc-fecha">{editando ? 'Primer vencimiento' : 'Próximo vencimiento'}</Label>
              <Input id="venc-fecha" type="date" value={v.fecha} onChange={e => poner({ fecha: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Se repite</Label>
              <Select value={String(v.cada_meses ?? 0)} onValueChange={x => poner({ cada_meses: Number(x) || null })}>
                <SelectTrigger aria-label="Se repite"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PERIODOS.map(([k, t]) => <SelectItem key={k} value={k}>{t}</SelectItem>)}
                  {v.cada_meses && !PERIODOS.some(([k]) => k === String(v.cada_meses)) && <SelectItem value={String(v.cada_meses)}>Cada {v.cada_meses} meses</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            {conMovimientos && <>
              <div className="space-y-1.5">
                <Label htmlFor="venc-importe">Importe</Label>
                <Input id="venc-importe" type="number" step="0.01" min="0" value={importe} onChange={e => setImporte(e.target.value)} placeholder="Opcional" />
              </div>
              <div className="space-y-1.5">
                <Label>Divisa</Label>
                <Select value={v.divisa} onValueChange={x => poner({ divisa: x })}>
                  <SelectTrigger aria-label="Divisa"><SelectValue /></SelectTrigger>
                  <SelectContent>{['MXN', 'USD', 'EUR'].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </>}
          </div>
          {conMovimientos && <>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={firme} onCheckedChange={c => setFirme(c === true)} disabled={importe.trim() === ''} />El importe del próximo ya está confirmado</label>
            <div className="space-y-1.5">
              <Label>Subcategorías donde buscar el {clase === 'cobro' ? 'cobro' : 'pago'}</Label>
              {v.categoria_ids.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {v.categoria_ids.map(id => (
                    <Badge key={id} variant="secondary" className="gap-1">{nombre(id)}
                      <button type="button" aria-label={`Quitar ${nombre(id)}`} onClick={() => poner({ categoria_ids: v.categoria_ids.filter(x => x !== id) })}><X className="h-3 w-3" /></button>
                    </Badge>
                  ))}
                </div>
              )}
              <Select value="" onValueChange={id => poner({ categoria_ids: [...v.categoria_ids, id] })}>
                <SelectTrigger aria-label="Añadir subcategoría"><SelectValue placeholder="Añadir subcategoría" /></SelectTrigger>
                <SelectContent className="max-h-72">{elegibles.map(c => <SelectItem key={c.id} value={c.id}>{c.categoria} · {c.subcategoria}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Sin subcategoría no se puede cerrar solo.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venc-texto">Palabras que debe llevar el movimiento</Label>
              <Input id="venc-texto" value={v.texto ?? ''} maxLength={100} onChange={e => poner({ texto: e.target.value })} placeholder="Opcional si la subcategoría es solo de este pago" />
            </div>
            {clase === 'pago' && v.ancla === 'fija' && (
              <div className="space-y-1.5">
                <Label htmlFor="venc-sumar">Otros cargos que se suman</Label>
                <Input id="venc-sumar" value={v.sumar_texto ?? ''} maxLength={200} onChange={e => poner({ sumar_texto: e.target.value })} placeholder="Ej.: cuota anual, iva aplicable" />
                <p className="text-xs text-muted-foreground">Para pagos en plazos o con el IVA aparte. Palabras de cada cargo, separadas por comas; se suman los de las mismas subcategorías desde el primer cargo. El importe de arriba es el del primer cargo.</p>
              </div>
            )}
          </>}
          <div className="grid gap-3 sm:grid-cols-2">
            {clase === 'pago' && (
              <div className="space-y-1.5">
                <Label htmlFor="venc-pronto">Fin del pronto pago</Label>
                <Input id="venc-pronto" type="date" value={v.pronto_pago ?? ''} onChange={e => poner({ pronto_pago: e.target.value || null })} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="venc-avisos">Avisar (días antes)</Label>
              <Input id="venc-avisos" value={avisos} onChange={e => setAvisos(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="venc-enlace">Enlace al portal</Label>
            <Input id="venc-enlace" type="url" value={v.enlace ?? ''} onChange={e => poner({ enlace: e.target.value })} placeholder="https://" />
          </div>
          {editando && <label className="flex items-center gap-2 text-sm"><Switch checked={v.activa} onCheckedChange={activa => poner({ activa })} />Activo</label>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {onBorrar ? <Button type="button" variant="ghost" className="text-destructive" onClick={onBorrar}>Borrar</Button> : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
              <Button type="submit" disabled={guardando}>Guardar</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
