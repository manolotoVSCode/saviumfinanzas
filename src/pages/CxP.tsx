import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { useFinanceDataSupabase } from '@/hooks/useFinanceDataSupabase';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import { useSubscriptionServices } from '@/hooks/useSubscriptionServices';
import { useVencimientos } from '@/hooks/useVencimientos';
import { useAnualesInactivos } from '@/hooks/useAnualesInactivos';
import { useProvisionesCxP } from '@/hooks/useProvisionesCxP';
import { computeCxP, CxPProvision, CxPRow, ETIQUETA_FRECUENCIA } from '@/lib/finance/cxp';
import { diasHasta, formatFechaCorta, parseFechaLocal } from '@/lib/finance/fechas';
import { toast } from '@/hooks/use-toast';
import { formatNumber } from '@/lib/formatters';
import { ProvisionForm, PayProvisionDialog } from '@/components/cxp/ProvisionDialogs';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CurrencyCode } from '@/lib/finance/dashboardMetrics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, CreditCard, Repeat, CalendarCheck, CalendarClock, Landmark, TrendingDown, Wallet, PiggyBank, Plus, CheckCircle2, Pencil, XCircle, Trash2, RotateCcw } from 'lucide-react';

const HORIZONTES = [30, 60, 90] as const;

const formatDate = (d: Date) =>
  d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

const CxP = () => {
  const financeData = useFinanceDataSupabase();
  const { formatCurrency, config } = useAppConfig();
  const { soloLectura } = useAuth();
  const { convertCurrency } = useExchangeRates();
  const { subscriptions } = useSubscriptionServices();
  const { provisiones, addProvision, updateProvision, deleteProvision, markAsPaid } = useProvisionesCxP();

  const { vencimientos: lista, decisiones, lecturas, loading: cargandoVencimientos, error: errorVencimientos } = useVencimientos();
  const vencimientos = useMemo(() => ({ lista, decisiones, lecturas }), [lista, decisiones, lecturas]);
  const { inactivos: anualesInactivos, loading: cargandoInactivos } = useAnualesInactivos();

  const [horizonte, setHorizonte] = useState<number>(30);
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<CxPProvision | null>(null);
  const [pagando, setPagando] = useState<CxPProvision | null>(null);
  const [borrando, setBorrando] = useState<CxPProvision | null>(null);

  const provisionesPorId = useMemo(() => new Map(provisiones.map((p) => [p.id, p])), [provisiones]);
  // Todas, sin importar el horizonte: una provisión recién creada para dentro de 3 meses
  // no sale en la tabla de «Próximos 30 días» y tiene que verse en algún sitio.
  const provisionesOrdenadas = useMemo(
    () => [...provisiones].sort((a, b) =>
      (a.estado === 'pendiente' ? 0 : 1) - (b.estado === 'pendiente' ? 0 : 1) || a.fecha.localeCompare(b.fecha)),
    [provisiones]
  );

  const baseCurrency = (config.currency as CurrencyCode) || 'MXN';

  const allRows = useMemo<CxPRow[]>(
    () =>
      computeCxP({
        transactions: financeData.transactions,
        categories: financeData.categories,
        accounts: financeData.accounts,
        subscriptions,
        provisiones,
        vencimientos,
        anualesInactivos,
        horizonte,
        baseCurrency,
      }),
    [financeData.transactions, financeData.categories, financeData.accounts, subscriptions, provisiones, vencimientos, anualesInactivos, horizonte, baseCurrency]
  );

  const totalEnBase = useMemo(
    () => allRows.reduce((sum, r) => sum + convertCurrency(r.monto, r.divisa, baseCurrency), 0),
    [allRows, convertCurrency, baseCurrency]
  );

  // Liquidez: saldo actual real de cuentas líquidas (Efectivo + Banco + Ahorros)
  // Desglose por tipo para mostrar de dónde viene el total
  const liquidezBreakdown = useMemo(() => {
    const acc: Record<string, number> = { Efectivo: 0, Banco: 0, Ahorros: 0 };
    financeData.accounts
      .filter((a) => ['Efectivo', 'Banco', 'Ahorros'].includes(a.tipo) && !a.vendida)
      .forEach((a) => {
        acc[a.tipo] += convertCurrency(a.saldoActual, a.divisa, baseCurrency);
      });
    return acc;
  }, [financeData.accounts, convertCurrency, baseCurrency]);

  const liquidez = liquidezBreakdown.Efectivo + liquidezBreakdown.Banco + liquidezBreakdown.Ahorros;

  const colchon = liquidez - totalEnBase;


  const totalPorTipo = (tipo: CxPRow['tipo']) =>
    allRows
      .filter((r) => r.tipo === tipo)
      .reduce((s, r) => s + convertCurrency(r.monto, r.divisa, baseCurrency), 0);

  if (financeData.loading || cargandoVencimientos || cargandoInactivos) {
    return (
      <Layout>
        <div className="animate-fade-in flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Cargando datos financieros...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const bloques: { key: string; label: string; icon: any; rows: CxPRow[]; tipo: CxPRow['tipo'] }[] = [
    { key: 'susc', label: 'Suscripciones', icon: CreditCard, rows: allRows.filter((r) => r.tipo === 'Suscripción'), tipo: 'Suscripción' },
    { key: 'anual', label: 'Pagos Anuales', icon: CalendarClock, rows: allRows.filter((r) => r.tipo === 'Pago anual'), tipo: 'Pago anual' },
    { key: 'venc', label: 'Vencimientos', icon: CalendarCheck, rows: allRows.filter((r) => r.tipo === 'Vencimiento'), tipo: 'Vencimiento' },
    { key: 'recur', label: 'Recurrentes', icon: Repeat, rows: allRows.filter((r) => r.tipo === 'Recurrente mensual'), tipo: 'Recurrente mensual' },
    { key: 'card', label: 'Tarjetas', icon: CreditCard, rows: allRows.filter((r) => r.tipo === 'Tarjeta de crédito'), tipo: 'Tarjeta de crédito' },
    { key: 'loan', label: 'Préstamos', icon: Landmark, rows: allRows.filter((r) => r.tipo === 'Préstamo'), tipo: 'Préstamo' },
    { key: 'prov', label: 'Provisiones', icon: PiggyBank, rows: allRows.filter((r) => r.tipo === 'Provisión'), tipo: 'Provisión' },
  ];


  return (
    <Layout>
      <div className="animate-fade-in space-y-6">

        <PageHeader title="CxP · Cuentas por Pagar" subtitle="Provisiones estimadas de dinero comprometido. Considéralo antes de gastar." actions={
          <div className="flex flex-wrap gap-2">
          {!soloLectura && <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Nueva provisión
          </Button>}
          <Select value={String(horizonte)} onValueChange={(v) => setHorizonte(parseInt(v))}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HORIZONTES.map((h) => (
                <SelectItem key={h} value={String(h)}>
                  Próximos {h} días
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </div>
        } />

        {errorVencimientos && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los vencimientos: el total puede no incluirlos.</p>}

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <TrendingDown className="h-4 w-4" /> Total CxP {horizonte}d
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">${formatCurrency(totalEnBase)}</p>
              <p className="text-xs text-muted-foreground">{baseCurrency} · {allRows.length} conceptos</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <Wallet className="h-4 w-4" /> Liquidez disponible
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">${formatCurrency(liquidez)}</p>
              <p className="text-xs text-muted-foreground">
                Saldo actual de cuentas líquidas
              </p>
              <div className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
                <div className="flex justify-between"><span>Efectivo</span><span>${formatCurrency(liquidezBreakdown.Efectivo)}</span></div>
                <div className="flex justify-between"><span>Banco</span><span>${formatCurrency(liquidezBreakdown.Banco)}</span></div>
                <div className="flex justify-between"><span>Ahorros</span><span>${formatCurrency(liquidezBreakdown.Ahorros)}</span></div>
              </div>

            </CardContent>
          </Card>
          <Card className={colchon < 0 ? 'border-destructive' : ''}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <AlertCircle className="h-4 w-4" /> Colchón tras CxP
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-2xl font-bold ${colchon < 0 ? 'text-destructive' : 'text-primary'}`}>
                ${formatCurrency(colchon)}
              </p>
              <p className="text-xs text-muted-foreground">
                {colchon < 0 ? '⚠️ Insuficiente para cubrir provisiones' : 'Disponible tras cubrir provisiones'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Desglose por tipo */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3">
          {bloques.map((b) => (
            <Card key={b.key}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <b.icon className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">{b.label}</p>
                </div>
                <p className="text-lg font-semibold">${formatCurrency(totalPorTipo(b.tipo))}</p>
                <p className="text-[10px] text-muted-foreground">{b.rows.length} conceptos</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabla unificada + tabs */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detalle de provisiones</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all">
              <TabsList className="mb-4 flex-wrap h-auto">
                <TabsTrigger value="all">Todo ({allRows.length})</TabsTrigger>
                {bloques.map((b) => (
                  <TabsTrigger key={b.key} value={b.key}>
                    {b.label} ({b.rows.length})
                  </TabsTrigger>
                ))}
              </TabsList>

              {[{ key: 'all', rows: allRows }, ...bloques.map((b) => ({ key: b.key, rows: b.rows }))].map(
                (t) => (
                  <TabsContent key={t.key} value={t.key}>
                    {t.rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        Sin provisiones en este horizonte
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Concepto</TableHead>
                              <TableHead>Tipo</TableHead>
                              <TableHead>Fecha estimada</TableHead>
                              <TableHead className="text-right">Monto</TableHead>
                              <TableHead>Divisa</TableHead>
                              <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {t.rows.map((r) => {
                              const dias = Math.ceil(
                                (r.fechaEstimada.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                              );
                              const prov = r.provisionId ? provisionesPorId.get(r.provisionId) : undefined;
                              return (
                                <TableRow key={r.id}>
                                  <TableCell>
                                    <div className="font-medium">{r.concepto}</div>
                                    {r.detalle && (
                                      <div className="text-xs text-muted-foreground">{r.detalle}</div>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline">{r.tipo}</Badge>
                                  </TableCell>
                                  <TableCell>
                                    <div>{formatDate(r.fechaEstimada)}</div>
                                    <div className={`text-xs ${dias < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                                      {dias < 0 ? `⚠️ vencido hace ${-dias}d` : dias <= 7 ? `⚠️ en ${dias}d` : `en ${dias} días`}
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right font-semibold">
                                    ${formatCurrency(r.monto)}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="secondary" className="text-xs">
                                      {r.divisa}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {prov && r.esProximoPago && !soloLectura && (
                                      <div className="flex justify-end gap-1">
                                        <Button size="sm" onClick={() => setPagando(prov)}>
                                          <CheckCircle2 className="h-3 w-3 mr-1" /> Pagar
                                        </Button>
                                        <Button size="sm" variant="ghost" title="Editar" onClick={() => setEditando(prov)}>
                                          <Pencil className="h-3 w-3" />
                                        </Button>
                                        <Button size="sm" variant="ghost" title="Cancelar provisión" onClick={() => updateProvision(prov.id, { estado: 'cancelado' })}>
                                          <XCircle className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </TabsContent>
                )
              )}
            </Tabs>
          </CardContent>
        </Card>

        {provisionesOrdenadas.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mis provisiones</CardTitle>
              <p className="text-xs text-muted-foreground">
                Todas las que has creado. Solo las pendientes dentro de los próximos {horizonte} días suman arriba.
              </p>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {provisionesOrdenadas.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="font-medium">{p.concepto}</div>
                          <div className="text-xs text-muted-foreground">
                            {[ETIQUETA_FRECUENCIA[p.frecuencia], p.notas].filter(Boolean).join(' · ')}
                          </div>
                        </TableCell>
                        <TableCell>
                          {p.estado === 'pendiente' && <Badge>Pendiente</Badge>}
                          {p.estado === 'pagado' && <Badge className="bg-green-600 hover:bg-green-700">Pagada</Badge>}
                          {p.estado === 'cancelado' && <Badge variant="outline">Cancelada</Badge>}
                        </TableCell>
                        <TableCell>
                          {p.estado === 'pendiente' ? (
                            <>
                              <div>{formatFechaCorta(parseFechaLocal(p.fecha))}</div>
                              {p.fecha_pago && (
                                <div className="text-xs text-muted-foreground">Último pago: {formatFechaCorta(parseFechaLocal(p.fecha_pago))}</div>
                              )}
                            </>
                          ) : formatFechaCorta(parseFechaLocal(p.fecha_pago ?? p.fecha))}
                        </TableCell>
                        <TableCell className="text-right font-mono">{formatNumber(p.monto)} {p.divisa}</TableCell>
                        <TableCell className="text-right">
                          {!soloLectura && <div className="flex justify-end gap-1">
                            {p.estado === 'pendiente' ? (
                              <>
                                <Button size="sm" onClick={() => setPagando(p)}>
                                  <CheckCircle2 className="h-3 w-3 mr-1" /> Pagar
                                </Button>
                                <Button size="sm" variant="ghost" title="Editar" onClick={() => setEditando(p)}>
                                  <Pencil className="h-3 w-3" />
                                </Button>
                                <Button size="sm" variant="ghost" title="Cancelar provisión" onClick={() => updateProvision(p.id, { estado: 'cancelado' })}>
                                  <XCircle className="h-3 w-3" />
                                </Button>
                              </>
                            ) : (
                              <Button size="sm" variant="ghost" title="Volver a pendiente" onClick={() => updateProvision(p.id, { estado: 'pendiente' })}>
                                <RotateCcw className="h-3 w-3" />
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" title="Eliminar" onClick={() => setBorrando(p)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {(formOpen || editando) && (
        <ProvisionForm
          initial={editando}
          defaultCurrency={baseCurrency}
          onCancel={() => { setFormOpen(false); setEditando(null); }}
          onSave={async (data) => {
            const { error } = editando ? await updateProvision(editando.id, data) : await addProvision(data);
            if (error) return;
            const dias = diasHasta(data.fecha);
            toast({
              title: editando ? 'Provisión actualizada' : 'Provisión guardada',
              description: dias > horizonte
                ? `Es para dentro de ${dias} días: sumará cuando entre en el horizonte. Mientras, la ves en «Mis provisiones».`
                : undefined,
            });
            setFormOpen(false); setEditando(null);
          }}
        />
      )}

      {pagando && (
        <PayProvisionDialog
          provision={pagando}
          onCancel={() => setPagando(null)}
          onConfirm={async (fechaPago) => {
            const { error } = await markAsPaid(pagando, fechaPago);
            if (!error) setPagando(null);
          }}
        />
      )}

      <AlertDialog open={!!borrando} onOpenChange={(o) => !o && setBorrando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar provisión?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra «{borrando?.concepto}». No afecta a ningún movimiento ni saldo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (borrando) deleteProvision(borrando.id); setBorrando(null); }}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default CxP;
