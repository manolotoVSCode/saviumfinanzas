import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, IdCard } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { fetchDocumentos } from '@/hooks/useDocumentos';
import { esAdmin } from '@/lib/admin';
import { financeQueryKeys, STALE_TIME } from '@/lib/finance/queryKeys';
import { vencenPronto } from '@/lib/documentos/alertas';
import { fechaCorta } from '@/lib/documentos/nota';
import { tituloDocumento } from '@/lib/documentos/tipos';
import { estadoVigencia, textoVigencia } from '@/lib/documentos/vigencia';
import { cn } from '@/lib/utils';

/** Aviso arriba del Dashboard: documentos vencidos o que vencen en menos de 3 meses. Solo el titular. */
export const DocumentosPorVencerWidget = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const admin = esAdmin(user?.id);
  // Misma clave que useDocumentos y useAlerts: comparten caché.
  const { data } = useQuery({
    queryKey: financeQueryKeys(user?.id).documentos,
    queryFn: () => fetchDocumentos(user!.id),
    staleTime: STALE_TIME,
    enabled: !!user && admin,
    retry: false,
  });
  const hoy = useMemo(() => new Date(), []);
  const pronto = useMemo(() => (data ? vencenPronto(data.documentos, hoy) : []), [data, hoy]);
  if (!admin || pronto.length === 0) return null;
  const nombre = new Map(data!.personas.map(p => [p.id, p.nombre.trim().split(/\s+/)[0]]));

  return (
    <Card className="border-amber-500/60 bg-amber-500/5">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/15">
              <IdCard className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="font-semibold">Documentos por renovar</p>
              <p className="text-xs text-muted-foreground">Vencidos o que vencen en menos de 3 meses</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate('/documentos')}>
            Ver documentos <ArrowRight className="h-3 w-3 ml-1" />
          </Button>
        </div>
        <ul className="divide-y divide-border/60">
          {pronto.map(d => {
            const vencido = estadoVigencia(d, hoy) === 'vencido';
            const quien = nombre.get(d.persona_id);
            return (
              <li key={d.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                <p className="font-medium truncate">{tituloDocumento(d)}{quien ? ` de ${quien}` : ''}</p>
                <p className={cn('text-xs whitespace-nowrap', vencido ? 'text-destructive' : 'text-amber-600 dark:text-amber-400')}>
                  {textoVigencia(d.vence!, hoy)} · {fechaCorta(d.vence!)}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
};
