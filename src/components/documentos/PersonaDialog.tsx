import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Parentesco, PARENTESCOS, Persona, TIPOS_SANGRE, TipoSangre } from '@/lib/documentos/tipos';

interface Props {
  abierto: boolean;
  persona: Persona | null;
  guardando: boolean;
  onGuardar: (p: Partial<Persona> & { nombre: string }) => Promise<void>;
  onCerrar: () => void;
}

/** Alta y edición de una persona de la familia (dueña de documentos). */
export function PersonaDialog({ abierto, persona, guardando, onGuardar, onCerrar }: Props) {
  const [nombre, setNombre] = useState('');
  const [parentesco, setParentesco] = useState<Parentesco>('yo');
  const [nacimiento, setNacimiento] = useState('');
  const [sangre, setSangre] = useState<TipoSangre | 'ninguno'>('ninguno');

  useEffect(() => {
    if (!abierto) return;
    setNombre(persona?.nombre ?? '');
    setParentesco(persona?.parentesco ?? 'yo');
    setNacimiento(persona?.nacimiento ?? '');
    setSangre(persona?.tipo_sangre ?? 'ninguno');
  }, [abierto, persona]);

  const guardar = async () => {
    if (!nombre.trim()) return;
    await onGuardar({ id: persona?.id, nombre, parentesco, nacimiento: nacimiento || null, tipo_sangre: sangre === 'ninguno' ? null : sangre, orden: persona?.orden ?? ORDEN[parentesco] });
    onCerrar();
  };

  return (
    <Dialog open={abierto} onOpenChange={a => !a && onCerrar()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{persona ? 'Editar persona' : 'Nueva persona'}</DialogTitle>
          <DialogDescription>La fecha de nacimiento va en la nota al compartir sus documentos; el tipo de sangre, solo en los de salud.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="persona-nombre">Nombre completo</Label>
            <Input id="persona-nombre" value={nombre} onChange={e => setNombre(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Parentesco</Label>
            <Select value={parentesco} onValueChange={v => setParentesco(v as Parentesco)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(PARENTESCOS) as Parentesco[]).map(p => <SelectItem key={p} value={p}>{PARENTESCOS[p]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="persona-nacimiento">Fecha de nacimiento <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Input id="persona-nacimiento" type="date" value={nacimiento} onChange={e => setNacimiento(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Tipo de sangre <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Select value={sangre} onValueChange={v => setSangre(v as TipoSangre | 'ninguno')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ninguno">Sin indicar</SelectItem>
                {TIPOS_SANGRE.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={guardando || !nombre.trim()}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Orden inicial en la lista: tú, tu pareja, los hijos y luego los demás. */
const ORDEN: Record<Parentesco, number> = { yo: 0, pareja: 1, hijo: 2, hija: 2, otro: 3 };
