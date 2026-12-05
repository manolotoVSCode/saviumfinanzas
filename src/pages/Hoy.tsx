import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarClock, ChevronRight, Cake, FileText, IdCard, ListChecks, Pin, Upload } from 'lucide-react';
import Layout from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CopiarNumero } from '@/components/documentos/CopiarNumero';
import { EstadoVigencia } from '@/components/documentos/TarjetaDocumento';
import { useAlerts } from '@/hooks/useAlerts';
import { useAnualesInactivos } from '@/hooks/useAnualesInactivos';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useChecklist } from '@/hooks/useChecklist';
import { useDocumentos } from '@/hooks/useDocumentos';
import { useFinanceDataSupabase } from '@/hooks/useFinanceDataSupabase';
import { usePendings } from '@/hooks/usePendings';
import { useProvisionesCxP } from '@/hooks/useProvisionesCxP';
import { useSubscriptionServices } from '@/hooks/useSubscriptionServices';
import { useUserProfile } from '@/hooks/useUserProfile';
import { useVencimientos } from '@/hooks/useVencimientos';
import { computeCxP } from '@/lib/finance/cxp';
import { CurrencyCode } from '@/lib/finance/dashboardMetrics';
import { evaluarVencimientos } from '@/lib/finance/vencimientos/cierre';
import { formatNumber } from '@/lib/formatters';
import { construirAgenda, porDia, TipoEvento } from '@/lib/hoy/agenda';
import { importacionPendiente } from '@/lib/hoy/importaciones';
import { tituloDocumento } from '@/lib/documentos/tipos';
import { aFecha, documentosPorAtender } from '@/lib/documentos/vigencia';
import { cn } from '@/lib/utils';

const DIAS_AGENDA = 14;
const MAX_IMPORTANTES = 3;

const saludo = (h: number) => (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches');

const ICONO: Record<TipoEvento, { Icono: typeof Cake; clase: string }> = {
  pago: { Icono: ArrowUpRight, clase: 'text-destructive' },
  cobro: { Icono: ArrowDownLeft, clase: 'text-primary' },
  vencimiento: { Icono: CalendarClock, clase: 'text-amber-600 dark:text-amber-400' },
  documento: { Icono: IdCard, clase: 'text-amber-600 dark:text-amber-400' },
  cumpleanos: { Icono: Cake, clase: 'text-pink-600 dark:text-pink-400' },
  tarea: { Icono: ListChecks, clase: 'text-muted-foreground' },
};

/** «Hoy», «Mañana», «Lunes 8». */
function nombreDia(iso: string, hoy: Date): string {
  const f = aFecha(iso);
  const dias = Math.round((f.getTime() - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime()) / 86_400_000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  const t = f.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', ...(f.getMonth() !== hoy.getMonth() ? { month: 'short' } : {}) });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * «Hoy»: tu agenda, no una lista de problemas. Números a un clic, lo que viene en 14 días de todas las pantallas,
 * lo que te toca importar, solo las alertas graves y los documentos por vencer.
 * Sin patrimonio ni gasto del mes en curso: el primero vive en Informes y el segundo siempre saldría incompleto.
 */
const Hoy = () => {
  const navigate = useNavigate();
  const hoy = useMemo(() => new Date(), []);
  const { profile } = useUserProfile();
  const { config } = useAppConfig();
  const baseCurrency = (config.currency as CurrencyCode) || 'MXN';

  const { transactions, categories, accounts, loading: cargandoFinanzas } = useFinanceDataSupabase();
  const { subscriptions } = useSubscriptionServices();
  const { provisiones } = useProvisionesCxP();
  const { vencimientos: listaV, decisiones, lecturas } = useVencimientos();
  const { inactivos: anualesInactivos } = useAnualesInactivos();
  const { pendings } = usePendings();
  const { items: tareas } = useChecklist();
  const { personas, documentos, disponible } = useDocumentos();
  const { alerts } = useAlerts();

  const agenda = useMemo(() => {
    if (cargandoFinanzas) return null;
    const vencimientos = { lista: listaV, decisiones, lecturas };
    const pagos = computeCxP({ transactions, categories, accounts, subscriptions, provisiones, vencimientos, anualesInactivos, horizonte: DIAS_AGENDA, baseCurrency, now: hoy });
    const hasta = new Date(hoy);
    hasta.setDate(hoy.getDate() + DIAS_AGENDA);
    const { ocurrencias } = evaluarVencimientos({ vencimientos: listaV, decisiones, lecturas, transacciones: transactions, hasta, now: hoy });
    return porDia(construirAgenda({ now: hoy, dias: DIAS_AGENDA, pagos, cobros: pendings, vencimientos: listaV, ocurrencias, documentos, personas, tareas }));
  }, [cargandoFinanzas, listaV, decisiones, lecturas, transactions, categories, accounts, subscriptions, provisiones, anualesInactivos, baseCurrency, hoy, pendings, documentos, personas, tareas]);

  const importacion = useMemo(() => (cargandoFinanzas ? null : importacionPendiente(accounts, transactions, hoy)), [cargandoFinanzas, accounts, transactions, hoy]);
  const importantes = useMemo(() => alerts.filter(a => a.severity === 'alta').sort((a, b) => a.date.getTime() - b.date.getTime()), [alerts]);
  const porAtender = useMemo(() => documentosPorAtender(documentos, hoy), [documentos, hoy]);
  const nombrePersona = useMemo(() => new Map(personas.map(p => [p.id, p.nombre])), [personas]);
  const fijados = documentos.filter(d => d.fijado);

  const fecha = hoy.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const nombre = profile?.nombre?.trim();
  const mesImportar = importacion?.mes.toLocaleDateString('es-MX', { month: 'long' });

  return (
    <Layout>
      <div className="space-y-6 animate-fade-in">
        <PageHeader title={`${saludo(hoy.getHours())}${nombre ? `, ${nombre}` : ''}`} subtitle={fecha.charAt(0).toUpperCase() + fecha.slice(1)} />

        {disponible && fijados.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><Pin className="h-4 w-4" />A un clic</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {fijados.flatMap(d => {
                const quien = nombrePersona.get(d.persona_id)?.split(' ')[0] ?? '';
                return [
                  ...(d.numero ? [{ k: `${d.id}-n`, etiqueta: `${tituloDocumento(d)} · ${quien}`, valor: d.numero }] : []),
                  ...d.datos.filter(x => x.valor).map((x, i) => ({ k: `${d.id}-${i}`, etiqueta: `${x.etiqueta} · ${quien}`, valor: x.valor })),
                ];
              }).map(n => <CopiarNumero key={n.k} etiqueta={n.etiqueta} valor={n.valor} />)}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="h-4 w-4" />Próximos {DIAS_AGENDA} días</CardTitle>
            </CardHeader>
            <CardContent>
              {!agenda ? <div className="h-40 animate-pulse rounded-lg bg-muted" />
                : agenda.length === 0 ? <p className="text-sm text-muted-foreground">Nada programado en las próximas dos semanas.</p>
                : <ol className="space-y-4">
                  {agenda.map(dia => (
                    <li key={dia.fecha}>
                      <h3 className={cn('text-xs font-semibold uppercase tracking-wide mb-1', dia.fecha === agenda[0].fecha && nombreDia(dia.fecha, hoy) === 'Hoy' ? 'text-primary' : 'text-muted-foreground')}>
                        {nombreDia(dia.fecha, hoy)}
                      </h3>
                      <ul className="space-y-0.5">
                        {dia.eventos.map(ev => {
                          const { Icono, clase } = ICONO[ev.tipo];
                          return (
                            <li key={ev.id}>
                              <button type="button" onClick={() => navigate(ev.href)} className="w-full flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted/60">
                                <Icono className={cn('h-4 w-4 shrink-0', clase)} aria-hidden />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm truncate">{ev.titulo}</span>
                                  {ev.detalle && <span className="block text-xs text-muted-foreground truncate">{ev.detalle}</span>}
                                </span>
                                {ev.monto !== undefined && (
                                  <span className={cn('text-sm tabular-nums shrink-0', ev.tipo === 'cobro' && 'text-primary')}>
                                    {ev.tipo === 'cobro' ? '+' : ''}{formatNumber(ev.monto, 0)} {ev.divisa}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ol>}
            </CardContent>
          </Card>

          <div className="space-y-6">
            {importacion && importacion.cuentas.length > 0 && (
              <Card>
                <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                  <CardTitle className="flex items-center gap-2 text-base"><Upload className="h-4 w-4" />Te toca importar {mesImportar}</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/transacciones')}>Importar<ChevronRight className="h-4 w-4 ml-1" /></Button>
                </CardHeader>
                <CardContent className="space-y-1">
                  {importacion.cuentas.map(c => (
                    <div key={c.id} className="flex items-center justify-between gap-3 px-2 py-1 text-sm">
                      <span className="truncate">{c.nombre}</span>
                      <span className="text-xs text-muted-foreground shrink-0">último: {c.ultimo.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {importantes.length > 0 && (
              <Card>
                <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                  <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-destructive" />Importante</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/alertas')}>Alertas<ChevronRight className="h-4 w-4 ml-1" /></Button>
                </CardHeader>
                <CardContent className="space-y-1">
                  {importantes.slice(0, MAX_IMPORTANTES).map(a => (
                    <button key={a.key} type="button" onClick={() => navigate(a.href)} className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-muted/60">
                      <span className="block text-sm font-medium truncate">{a.title}</span>
                      <span className="block text-xs text-muted-foreground line-clamp-2">{a.detail}</span>
                    </button>
                  ))}
                  {importantes.length > MAX_IMPORTANTES && <p className="px-2 text-xs text-muted-foreground">y {importantes.length - MAX_IMPORTANTES} más</p>}
                </CardContent>
              </Card>
            )}

            {disponible && (
              <Card>
                <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                  <CardTitle className="flex items-center gap-2 text-base"><FileText className="h-4 w-4" />Documentos</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/documentos')}>Ver todos<ChevronRight className="h-4 w-4 ml-1" /></Button>
                </CardHeader>
                <CardContent className="space-y-1">
                  {documentos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sube tus documentos para tener sus números a mano y saber cuándo vencen.</p>
                  ) : porAtender.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Ninguno vence pronto.</p>
                  ) : porAtender.map(d => (
                    <button key={d.id} type="button" onClick={() => navigate('/documentos')} className="w-full flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted/60">
                      <span className="min-w-0 flex-1 text-sm truncate">{tituloDocumento(d)} · {nombrePersona.get(d.persona_id)}</span>
                      <EstadoVigencia vence={d.vence} tipo={d.tipo} hoy={hoy} />
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Hoy;
