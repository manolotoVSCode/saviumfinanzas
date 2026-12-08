import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { financeQueryKeys, STALE_TIME } from '@/lib/finance/queryKeys';
import { esTablaInexistente } from '@/lib/finance/familia';
import type { Decision, LecturaKm, Vencimiento } from '@/lib/finance/vencimientos/tipos';

interface DatosVencimientos { vencimientos: Vencimiento[]; decisiones: Decision[]; lecturas: LecturaKm[]; disponible: boolean }
const VACIO: DatosVencimientos = { vencimientos: [], decisiones: [], lecturas: [], disponible: false };

export type VencimientoNuevo = Omit<Vencimiento, 'id' | 'archivado' | 'created_at'>;
export type DecisionNueva = Omit<Decision, 'id'>;

/** Sin la migración aplicada no hay vencimientos y todo lo demás sigue igual. */
const fetchVencimientos = async (datosId: string): Promise<DatosVencimientos> => {
  const [v, d, l] = await Promise.all([
    supabase.from('vencimientos').select('id, activo_id, clase, tipo, concepto, ancla, fecha, cada_meses, cada_km, ultimo_km, cita, importe, importe_de, divisa, categoria_ids, texto, sumar_texto, proveedor, pronto_pago, pronto_pago_de, avisos, enlace, activa, archivado, created_at').eq('user_id', datosId).order('fecha'),
    supabase.from('vencimiento_decisiones').select('id, vencimiento_id, ocurrencia, tipo, fecha_real, transaccion_id').eq('user_id', datosId).order('created_at'),
    supabase.from('activo_kilometrajes').select('activo_id, fecha, km, km_anual').eq('user_id', datosId).order('fecha'),
  ]);
  const error = v.error ?? d.error ?? l.error;
  if (error) {
    if (esTablaInexistente(error)) return VACIO;
    throw error;
  }
  return {
    vencimientos: (v.data ?? []).map(x => ({ ...x, importe: x.importe === null ? null : Number(x.importe) })) as Vencimiento[],
    decisiones: (d.data ?? []) as Decision[],
    lecturas: l.data ?? [],
    disponible: true,
  };
};

/** Vencimientos del titular, sus decisiones y lecturas de kilometraje. El estado se calcula: evaluarVencimientos. */
export const useVencimientos = () => {
  const { user, datosId } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const QK = financeQueryKeys(user?.id);

  const query = useQuery({
    queryKey: QK.vencimientos,
    queryFn: () => fetchVencimientos(datosId!),
    staleTime: STALE_TIME,
    enabled: !!datosId,
    retry: 1,
  });
  const datos = query.data ?? VACIO;

  const opciones = {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QK.vencimientos }),
    onError: (error: unknown) => {
      console.error('Error saving vencimientos:', error);
      toast({ title: 'Error', description: 'No se pudo guardar el vencimiento', variant: 'destructive' });
      queryClient.invalidateQueries({ queryKey: QK.vencimientos });
    },
  };
  const usuario = () => { if (!user) throw new Error('Sin sesión'); return user.id; };

  const crear = useMutation({
    mutationFn: async (v: VencimientoNuevo) => {
      const { error } = await supabase.from('vencimientos').insert({ ...v, user_id: usuario() });
      if (error) throw error;
    },
    ...opciones,
  });
  const actualizar = useMutation({
    mutationFn: async ({ id, ...cambios }: Partial<VencimientoNuevo> & { id: string }) => {
      const { error } = await supabase.from('vencimientos').update(cambios).eq('id', id);
      if (error) throw error;
    },
    ...opciones,
  });
  const borrar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('vencimientos').delete().eq('id', id);
      if (error) throw error;
    },
    ...opciones,
  });
  const decidir = useMutation({
    mutationFn: async (ds: DecisionNueva[]) => {
      const { error } = await supabase.from('vencimiento_decisiones').insert(ds.map(d => ({ ...d, user_id: usuario() })));
      if (error) throw error;
    },
    ...opciones,
  });
  const quitarDecision = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('vencimiento_decisiones').delete().eq('id', id);
      if (error) throw error;
    },
    ...opciones,
  });

  return {
    ...datos,
    loading: query.isPending && !!datosId,
    error: query.isError,
    crear: crear.mutateAsync,
    actualizar: actualizar.mutateAsync,
    borrar: borrar.mutateAsync,
    decidir: decidir.mutateAsync,
    quitarDecision: quitarDecision.mutateAsync,
    guardando: crear.isPending || actualizar.isPending || decidir.isPending,
  };
};
