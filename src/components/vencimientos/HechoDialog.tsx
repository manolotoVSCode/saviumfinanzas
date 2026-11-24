import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toFechaISO } from '@/lib/finance/fechas';
import type { FilaVencimiento } from '@/lib/finance/vencimientos/presentacion';

interface Props {
  fila: FilaVencimiento;
  guardando: boolean;
  onCancelar: () => void;
  /** `nuevaFecha` solo en documentos: la del documento renovado. */
  onConfirmar: (fecha: string, nuevaFecha: string | null) => void;
}

export const HechoDialog = ({ fila, guardando, onCancelar, onConfirmar }: Props) => {
  const documento = fila.vencimiento?.clase === 'documento';
  const [fecha, setFecha] = useState(toFechaISO(new Date()));
  const [nueva, setNueva] = useState('');

  return (
    <Dialog open onOpenChange={o => !o && onCancelar()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{fila.concepto}</DialogTitle>
          <DialogDescription>
            {documento ? 'Si lo renovaste, pon hasta cuándo vale el nuevo. Si no, déjalo vacío y se da por cerrado.'
              : 'No crea ningún movimiento. Úsalo si lo pagaste en efectivo o no quieres esperar a la importación.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="hecho-fecha">{documento ? 'Nueva fecha de vencimiento' : 'Fecha en que se hizo'}</Label>
          {documento
            ? <Input id="hecho-fecha" type="date" value={nueva} min={fila.fecha} onChange={e => setNueva(e.target.value)} />
            : <Input id="hecho-fecha" type="date" value={fecha} max={toFechaISO(new Date())} onChange={e => setFecha(e.target.value)} />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancelar}>Cancelar</Button>
          <Button disabled={guardando || (!documento && !fecha)} onClick={() => onConfirmar(fecha, documento && nueva ? nueva : null)}>Confirmar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
