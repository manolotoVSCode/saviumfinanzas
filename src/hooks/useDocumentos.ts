import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { financeQueryKeys, STALE_TIME } from '@/lib/finance/queryKeys';
import { esTablaInexistente } from '@/lib/finance/familia';
import { crearMini, rutaMini } from '@/components/documentos/mini';
import type { DatoExtra, Documento, DocumentoNuevo, Persona } from '@/lib/documentos/tipos';

export const BUCKET_DOCUMENTOS = 'documentos';

interface DatosDocumentos { personas: Persona[]; documentos: Documento[]; disponible: boolean }
const VACIO: DatosDocumentos = { personas: [], documentos: [], disponible: false };

// Tablas nuevas: aún no están en los tipos generados de Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabla = (t: 'personas' | 'documentos') => supabase.from(t as any);

/** Sin la migración aplicada no hay documentos y el resto de Savium sigue igual. */
export const fetchDocumentos = async (userId: string): Promise<DatosDocumentos> => {
  const [p, d] = await Promise.all([
    tabla('personas').select('id, nombre, parentesco, nacimiento, tipo_sangre, orden').eq('user_id', userId).order('orden').order('created_at'),
    tabla('documentos').select('id, persona_id, tipo, nombre, numero, pais, emitido, vence, datos, notas, archivos, fijado, created_at').eq('user_id', userId).order('created_at'),
  ]);
  const error = p.error ?? d.error;
  if (error) {
    if (esTablaInexistente(error)) return VACIO;
    throw error;
  }
  return {
    personas: (p.data ?? []) as unknown as Persona[],
    documentos: ((d.data ?? []) as unknown as Documento[]).map(x => ({ ...x, datos: (x.datos ?? []) as DatoExtra[], archivos: x.archivos ?? [] })),
    disponible: true,
  };
};

/** Un archivo del editor: ya guardado (ruta) o recién encuadrado (por subir). */
export type ArchivoEditor =
  | { clase: 'guardado'; ruta: string }
  | { clase: 'nuevo'; blob: Blob; tipo: 'image/jpeg' | 'application/pdf' };

/** Cada archivo con su miniatura (`.mini.jpg`), para borrar los dos juntos. Si la miniatura no existe, Storage la ignora. */
const conMinis = (rutas: string[]) => rutas.flatMap(r => [r, rutaMini(r)]);

/** Sube la miniatura de un archivo. Si falla no pasa nada: se rehace al mostrarla. */
export async function subirMini(ruta: string, archivo: Blob): Promise<Blob | null> {
  try {
    const mini = await crearMini(archivo);
    await supabase.storage.from(BUCKET_DOCUMENTOS).upload(rutaMini(ruta), mini, { contentType: 'image/jpeg', upsert: true });
    return mini;
  } catch {
    return null;
  }
}

const extension = (tipo: string) => (tipo === 'application/pdf' ? 'pdf' : 'jpg');

/** URL firmada de corta duración: el bucket es privado. */
export async function urlFirmada(ruta: string, segundos = 600): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(ruta, segundos);
  if (error || !data) throw error ?? new Error('Sin URL');
  return data.signedUrl;
}

export async function descargarArchivo(ruta: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET_DOCUMENTOS).download(ruta);
  if (error || !data) throw error ?? new Error('No se pudo descargar');
  return data;
}

/** Personas y documentos del titular. Solo el dueño los lee: las lectoras no tienen acceso. */
export const useDocumentos = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const QK = financeQueryKeys(userId);

  const query = useQuery({
    queryKey: QK.documentos,
    queryFn: () => fetchDocumentos(userId!),
    enabled: !!userId,
    staleTime: STALE_TIME,
  });
  const recargar = () => queryClient.invalidateQueries({ queryKey: QK.documentos });
  const fallo = (titulo: string) => (e: unknown) => {
    console.error(titulo, e);
    toast({ title: titulo, description: e instanceof Error ? e.message : 'Inténtalo de nuevo', variant: 'destructive' });
  };

  const guardarPersona = useMutation({
    mutationFn: async ({ id, ...datos }: Partial<Persona> & { nombre: string }) => {
      const fila = { nombre: datos.nombre.trim(), parentesco: datos.parentesco ?? 'otro', nacimiento: datos.nacimiento || null, tipo_sangre: datos.tipo_sangre ?? null, orden: datos.orden ?? 0 };
      const { error } = id
        ? await tabla('personas').update(fila).eq('id', id).eq('user_id', userId!)
        : await tabla('personas').insert({ ...fila, user_id: userId! });
      if (error) throw error;
    },
    onSuccess: recargar,
    onError: fallo('No se pudo guardar la persona'),
  });

  const borrarPersona = useMutation({
    mutationFn: async (id: string) => {
      const rutas = (query.data?.documentos ?? []).filter(d => d.persona_id === id).flatMap(d => d.archivos);
      const { error } = await tabla('personas').delete().eq('id', id).eq('user_id', userId!);
      if (error) throw error;
      if (rutas.length) await supabase.storage.from(BUCKET_DOCUMENTOS).remove(conMinis(rutas));
    },
    onSuccess: recargar,
    onError: fallo('No se pudo borrar la persona'),
  });

  /**
   * Guarda un documento con sus archivos: sube los nuevos, guarda la fila y borra los que se quitaron.
   * Si la fila falla, se borran los recién subidos para no dejar huérfanos.
   */
  const guardarDocumento = useMutation({
    mutationFn: async ({ id, datos, archivos }: { id: string | null; datos: Omit<DocumentoNuevo, 'archivos'>; archivos: ArchivoEditor[] }) => {
      const docId = id ?? crypto.randomUUID();
      const anteriores = id ? (query.data?.documentos.find(d => d.id === id)?.archivos ?? []) : [];
      const subidos: string[] = [];
      try {
        const rutas: string[] = [];
        for (const a of archivos) {
          if (a.clase === 'guardado') { rutas.push(a.ruta); continue; }
          const ruta = `${userId}/${docId}/${crypto.randomUUID()}.${extension(a.tipo)}`;
          const { error } = await supabase.storage.from(BUCKET_DOCUMENTOS).upload(ruta, a.blob, { contentType: a.tipo, upsert: false });
          if (error) throw error;
          subidos.push(ruta);
          rutas.push(ruta);
          await subirMini(ruta, a.blob);
        }
        const fila = {
          ...datos,
          nombre: datos.nombre?.trim() || null,
          numero: datos.numero?.trim() || null,
          pais: datos.pais?.trim() || null,
          notas: datos.notas?.trim() || null,
          emitido: datos.emitido || null,
          vence: datos.vence || null,
          datos: datos.datos.filter(d => d.etiqueta.trim() || d.valor.trim()).map(d => ({ etiqueta: d.etiqueta.trim(), valor: d.valor.trim() })),
          archivos: rutas,
        };
        const { error } = id
          ? await tabla('documentos').update(fila).eq('id', id).eq('user_id', userId!)
          : await tabla('documentos').insert({ ...fila, id: docId, user_id: userId! });
        if (error) throw error;
        const quitados = anteriores.filter(r => !rutas.includes(r));
        if (quitados.length) await supabase.storage.from(BUCKET_DOCUMENTOS).remove(conMinis(quitados));
      } catch (e) {
        if (subidos.length) await supabase.storage.from(BUCKET_DOCUMENTOS).remove(conMinis(subidos));
        throw e;
      }
    },
    onSuccess: recargar,
    onError: fallo('No se pudo guardar el documento'),
  });

  const borrarDocumento = useMutation({
    mutationFn: async (doc: Documento) => {
      const { error } = await tabla('documentos').delete().eq('id', doc.id).eq('user_id', userId!);
      if (error) throw error;
      if (doc.archivos.length) await supabase.storage.from(BUCKET_DOCUMENTOS).remove(conMinis(doc.archivos));
    },
    onSuccess: recargar,
    onError: fallo('No se pudo borrar el documento'),
  });

  const fijar = useMutation({
    mutationFn: async ({ id, fijado }: { id: string; fijado: boolean }) => {
      const { error } = await tabla('documentos').update({ fijado }).eq('id', id).eq('user_id', userId!);
      if (error) throw error;
    },
    onMutate: async ({ id, fijado }) => {
      await queryClient.cancelQueries({ queryKey: QK.documentos });
      queryClient.setQueryData<DatosDocumentos>(QK.documentos, prev => prev && ({ ...prev, documentos: prev.documentos.map(d => (d.id === id ? { ...d, fijado } : d)) }));
    },
    onError: (e) => { fallo('No se pudo fijar')(e); recargar(); },
  });

  const datos = query.data ?? VACIO;
  return {
    personas: datos.personas,
    documentos: datos.documentos,
    disponible: datos.disponible,
    loading: query.isPending && !!userId,
    error: query.error,
    guardarPersona: guardarPersona.mutateAsync,
    borrarPersona: borrarPersona.mutateAsync,
    guardarDocumento: guardarDocumento.mutateAsync,
    borrarDocumento: borrarDocumento.mutateAsync,
    fijar: fijar.mutate,
    guardando: guardarPersona.isPending || guardarDocumento.isPending || borrarDocumento.isPending || borrarPersona.isPending,
  };
};
