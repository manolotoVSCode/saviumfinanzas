import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, HelpCircle, X } from 'lucide-react';
import { formatFechaCorta, parseFechaLocal } from '@/lib/finance/fechas';
import type { Evaluacion, OcurrenciaEvaluada } from '@/lib/finance/vencimientos/cierre';
import type { Vencimiento } from '@/lib/finance/vencimientos/tipos';
import type { DecisionNueva } from '@/hooks/useVencimientos';
import { Transaction } from '@/types/finance';

interface Props {
  evaluacion: Evaluacion;
  vencimientos: Vencimiento[];
  transacciones: Map<string, Transaction>;
  formatCurrency: (n: number) => string;
  guardando: boolean;
  onDecidir: (d: DecisionNueva[]) => void;
}

const dia = (iso: string) => formatFechaCorta(parseFechaLocal(iso));

/** Movimientos que pueden ser el pago de un vencimiento y no están claros: uno por fila, con sí o no. */
export const PorConfirmar = ({ evaluacion, vencimientos, transacciones, formatCurrency, guardando, onDecidir }: Props) => {
  // A qué ocurrencia se asigna cada movimiento, si no es la propuesta.
  const [elegida, setElegida] = useState<Record<string, string>>({});
  const dudosas = evaluacion.ocurrencias.filter(o => o.estado === 'por_confirmar');
  if (dudosas.length === 0) return null;
  const porId = new Map(vencimientos.map(v => [v.id, v]));

  const anteriores = (o: OcurrenciaEvaluada) =>
    evaluacion.ocurrencias.filter(x => x.vencimientoId === o.vencimientoId && x.ocurrencia < o.ocurrencia && x.estado !== 'cubierto').map(x => x.ocurrencia).slice(-1);

  return (
    <Card className="border-primary/40">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><HelpCircle className="h-5 w-5 text-primary" />Por confirmar ({dudosas.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {dudosas.map(o => {
          const v = porId.get(o.vencimientoId);
          if (!v) return null;
          const opciones = [...anteriores(o), o.ocurrencia];
          return (
            <div key={`${o.vencimientoId}:${o.ocurrencia}`} className="space-y-2">
              <p className="text-sm">
                <span className="font-semibold">{v.concepto}</span>
                <span className="text-muted-foreground"> · {dia(o.fecha)}{o.importe !== null && ` · se espera $${formatCurrency(o.importe)} ${v.divisa}`}</span>
              </p>
              {o.candidatos.map(id => {
                const t = transacciones.get(id);
                if (!t) return null;
                const clave = `${o.vencimientoId}:${id}`;
                const destino = elegida[clave] ?? o.ocurrencia;
                return (
                  <div key={id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                    <div className="flex-1 min-w-[12rem]">
                      <p className="truncate">{t.comentario || 'Sin texto'}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{formatFechaCorta(t.fecha)} · ${formatCurrency(v.clase === 'cobro' ? t.ingreso : t.gasto)} {t.divisa}</p>
                    </div>
                    {opciones.length > 1 && (
                      <Select value={destino} onValueChange={x => setElegida(p => ({ ...p, [clave]: x }))}>
                        <SelectTrigger className="w-44 h-8" aria-label="Vencimiento al que corresponde"><SelectValue /></SelectTrigger>
                        <SelectContent>{opciones.map(x => <SelectItem key={x} value={x}>El del {dia(x)}</SelectItem>)}</SelectContent>
                      </Select>
                    )}
                    <Button size="sm" disabled={guardando} onClick={() => onDecidir([{ vencimiento_id: v.id, ocurrencia: destino, tipo: 'vinculado', fecha_real: null, transaccion_id: id }])}>
                      <Check className="h-4 w-4 mr-1" />Sí, es este
                    </Button>
                    <Button size="sm" variant="outline" disabled={guardando} onClick={() => onDecidir([{ vencimiento_id: v.id, ocurrencia: o.ocurrencia, tipo: 'rechazado', fecha_real: null, transaccion_id: id }])}>
                      <X className="h-4 w-4 mr-1" />No
                    </Button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
