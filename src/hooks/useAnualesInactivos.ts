import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { financeQueryKeys, STALE_TIME } from '@/lib/finance/queryKeys';
import { readInactiveAnnualIds } from '@/lib/finance/annualPayments';
import { esTablaInexistente } from '@/lib/finance/familia';
import { migrarInactivos } from '@/lib/finance/vencimientos/migrarInactivos';

const CLAVE_LOCAL = 'inactive_annual_payments';
let migrando = false;

/** null = sin la migración aplicada: se sigue usando lo guardado en este navegador. */
const fetchInactivos = async (datosId: string): Promise<string[] | null> => {
  const { data, error } = await supabase.from('anuales_inactivos').select('grupo_id').eq('user_id', datosId);
  if (error) {
    if (esTablaInexistente(error)) return null;
    throw error;
  }
  return (data ?? []).map(d => d.grupo_id);
};

/** Pagos anuales detectados que el usuario desactivó. Antes vivían en cada navegador; se suben una vez. */
export const useAnualesInactivos = () => {
  const { user, datosId, soloLectura } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const QK = financeQueryKeys(user?.id);
  const [locales, setLocales] = useState(readInactiveAnnualIds);

  const query = useQuery({
    queryKey: QK.anualesInactivos,
    queryFn: () => fetchInactivos(datosId!),
    staleTime: STALE_TIME,
    enabled: !!datosId,
    retry: 1,
  });
  const remotos = query.data;

  const guardar = async (ids: string[]) => {
    const { error } = await supabase.from('anuales_inactivos')
      .upsert(ids.map(grupo_id => ({ user_id: user!.id, grupo_id })), { onConflict: 'user_id,grupo_id', ignoreDuplicates: true });
    if (error) throw error;
  };

  // El hook se monta en varios sitios: si otro ya migró, este debe releer lo local.
  useEffect(() => setLocales(readInactiveAnnualIds()), [remotos]);

  const disponible = !!remotos;
  useEffect(() => {
    if (!disponible || !user || migrando) return;
    migrando = true;
    migrarInactivos({
      soloLectura,
      categorias: async () => {
        const { data, error } = await supabase.from('categorias').select('id').eq('user_id', user.id);
        if (error) throw error;
        return new Set((data ?? []).map(c => c.id));
      },
      leer: () => localStorage.getItem(CLAVE_LOCAL),
      guardar,
      limpiar: resto => {
        if (resto.length > 0) localStorage.setItem(CLAVE_LOCAL, JSON.stringify(resto));
        else localStorage.removeItem(CLAVE_LOCAL);
        localStorage.removeItem('annual_payments_order');
      },
    }).then(hecho => {
      if (!hecho) return;
      setLocales(readInactiveAnnualIds());
      queryClient.invalidateQueries({ queryKey: QK.anualesInactivos });
    }).finally(() => { migrando = false; });
    // Una vez por sesión y usuario: `guardar` y las claves dependen solo de él.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disponible, user?.id, soloLectura]);

  // Mientras se suben, cuentan los dos. La lectora no usa los de su navegador.
  const inactivos = useMemo(
    () => new Set([...(remotos ?? []), ...(soloLectura ? [] : locales)]),
    [remotos, locales, soloLectura],
  );

  const alternar = useMutation({
    mutationFn: async (id: string) => {
      if (!user || soloLectura) return;
      if (!disponible) {
        const nuevos = new Set(locales);
        if (!nuevos.delete(id)) nuevos.add(id);
        localStorage.setItem(CLAVE_LOCAL, JSON.stringify([...nuevos]));
        setLocales(nuevos);
        return;
      }
      if (!inactivos.has(id)) return guardar([id]);
      const { error } = await supabase.from('anuales_inactivos').delete().eq('user_id', user.id).eq('grupo_id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QK.anualesInactivos }),
    onError: (error) => {
      console.error('Error saving anuales inactivos:', error);
      toast({ title: 'Error', description: 'No se pudo guardar el cambio', variant: 'destructive' });
    },
  });

  return { inactivos, loading: query.isPending && !!datosId, alternar: alternar.mutate };
};
