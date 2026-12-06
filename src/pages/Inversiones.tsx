import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import Layout from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import CriptomonedasManager from '@/components/CriptomonedasManager';
import { InvestmentTypesManager } from '@/components/investments/InvestmentTypesManager';
import { InvestmentDialog } from '@/components/investments/InvestmentDialog';
import { InvestmentTrackingDialog } from '@/components/investments/InvestmentTrackingDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useInvestments } from '@/hooks/useInvestments';
import { useInvestmentTypes } from '@/hooks/useInvestmentTypes';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import { useCriptomonedas } from '@/hooks/useCriptomonedas';
import { useFinanceDataSupabase } from '@/hooks/useFinanceDataSupabase';

import { formatNumber } from '@/lib/formatters';
import { Investment } from '@/types/investments';
import { cobradoInversionesAnio, investmentReturn, rendimientoInversiones } from '@/lib/finance/investmentReturn';
import { LineChart, Pencil, Plus, RefreshCw, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['hsl(var(--grafica))', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#0088FE'];

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-MX');
};

const Inversiones = (): JSX.Element => {
  const {
    investments, valuations, payouts, loading,
    saveInvestment, deleteInvestment, addValuation, deleteValuation, addPayout, deletePayout,
  } = useInvestments();
  const { types } = useInvestmentTypes();
  const { config } = useAppConfig();
  const { convertCurrency } = useExchangeRates();
  const { criptomonedas } = useCriptomonedas();
  const { soloLectura } = useAuth();
  const { transactions } = useFinanceDataSupabase();
  const prefCurrency = (config.currency as 'MXN' | 'USD' | 'EUR') || 'MXN';


  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [tracking, setTracking] = useState<Investment | null>(null);
  const [toDelete, setToDelete] = useState<Investment | null>(null);
  const [viewCurrency, setViewCurrency] = useState<'MXN' | 'USD' | 'EUR'>(
    (config.currency as 'MXN' | 'USD' | 'EUR') || 'MXN',
  );


  const activas = useMemo(() => investments.filter((i) => i.activa !== false), [investments]);

  // Rendimiento = cambio de valor + intereses cobrados en otras cuentas; «Cobrado este año» ya va dentro.
  const totals = useMemo(
    () => rendimientoInversiones(investments, transactions, convertCurrency, prefCurrency),
    [investments, transactions, convertCurrency, prefCurrency],
  );
  const cobrosAnio = useMemo(
    () => cobradoInversionesAnio(transactions, new Date().getFullYear(), convertCurrency, prefCurrency),
    [transactions, convertCurrency, prefCurrency],
  );

  const usageCount = useMemo(() => {
    const map: Record<string, number> = {};
    investments.forEach((i) => {
      if (i.tipo_id) map[i.tipo_id] = (map[i.tipo_id] || 0) + 1;
    });
    return map;
  }, [investments]);

  const grupos = useMemo(() => {
    const map = new Map<string, { nombre: string; items: Investment[] }>();
    activas.forEach((i) => {
      const t = types.find((x) => x.id === i.tipo_id);
      const key = t?.id || 'sin-tipo';
      if (!map.has(key)) map.set(key, { nombre: t?.nombre || 'Sin tipo asignado', items: [] });
      map.get(key)!.items.push(i);
    });
    // Empresas al final, bienes raíces penúltimo
    const rank = (nombre: string) => {
      const n = nombre.toLowerCase();
      if (n.includes('empresa')) return 2;
      if (n.includes('raíz') || n.includes('raiz') || n.includes('inmueble')) return 1;
      return 0;
    };
    return Array.from(map.values()).sort((a, b) => rank(a.nombre) - rank(b.nombre));
  }, [activas, types]);

  const kind = (nombre: string) => {
    const n = nombre.toLowerCase();
    if (n.includes('empresa')) return 'empresas' as const;
    if (n.includes('raíz') || n.includes('raiz') || n.includes('inmueble')) return 'raices' as const;
    return 'general' as const;
  };
  const gruposPortafolio = grupos.filter((g) => kind(g.nombre) === 'general');
  const gruposRaices = grupos.filter((g) => kind(g.nombre) === 'raices');
  const gruposEmpresas = grupos.filter((g) => kind(g.nombre) === 'empresas');

  const cryptoValue = criptomonedas.reduce((s, c) => s + (c.valor_actual_usd ?? c.valor_compra_usd ?? 0), 0);
  const cryptoEnVista = viewCurrency === 'USD' ? cryptoValue : convertCurrency(cryptoValue, 'USD', viewCurrency);

  const pieData = [
    ...grupos.map((g) => ({
      name: g.nombre,
      value: Math.abs(
        g.items
          .filter((i) => (i.moneda || 'MXN') === viewCurrency)
          .reduce((s, i) => s + (i.valor_actual || i.monto_invertido || 0), 0),
      ),
    })),
    { name: 'Criptomonedas', value: Math.abs(cryptoEnVista) },
  ].filter((d) => d.value > 0);


  const openNew = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (i: Investment) => { setEditing(i); setDialogOpen(true); };

  const renderGrupo = (g: { nombre: string; items: Investment[] }) => (
    <Card key={g.nombre}>
      <CardHeader>
        <CardTitle className="text-lg">{g.nombre}</CardTitle>
        <CardDescription>{g.items.length} inversión{g.items.length !== 1 ? 'es' : ''}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {g.items.map((i) => {
          const { invertido, valor, delta, pct, ultima } = investmentReturn(i, valuations);
          const tipo = types.find((t) => t.id === i.tipo_id);
          const esPatrimonial = tipo?.comportamiento === 'activo_patrimonial';
          const esManual = tipo?.comportamiento === 'valuacion_manual' || esPatrimonial;
          const cobraIntereses =
            tipo?.comportamiento === 'interes_fijo' && i.modalidad_pago !== 'Reinversión';
          const tasaMensual = i.rendimiento_neto ?? (i.tasa_anual ? i.tasa_anual / 12 : null);
          const interesMensual = tasaMensual ? (i.monto_invertido || 0) * (tasaMensual / 100) : 0;
          const mesesTranscurridos = (() => {
            if (!i.fecha_inicio) return 0;
            const [y, m] = i.fecha_inicio.split('-').map(Number);
            const hoy = new Date();
            return Math.max(0, (hoy.getFullYear() - y) * 12 + (hoy.getMonth() + 1 - m));
          })();
          const devengado = interesMensual * mesesTranscurridos;
          const cobrado = payouts
            .filter((p) => p.inversion_id === i.id)
            .reduce((s, p) => s + p.monto, 0);
          return (
            <div key={i.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold truncate">{i.nombre}</h3>
                  <Badge variant="outline" className="text-xs">{i.moneda}</Badge>
                  {i.modalidad_pago && !esPatrimonial && <Badge variant="secondary" className="text-xs">{i.modalidad_pago}</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                  <div>Inicio: {fmtDate(i.fecha_inicio)}{i.fecha_vencimiento ? ` · Vence: ${fmtDate(i.fecha_vencimiento)}` : ''}</div>
                  {i.tasa_anual ? <div>Tasa anual: {i.tasa_anual}%</div> : null}
                  {cobraIntereses && tasaMensual ? (
                    <div>
                      Interés mensual ({tasaMensual}%): {i.moneda} {formatNumber(interesMensual)} · devengado estimado{' '}
                      {formatNumber(devengado)} en {mesesTranscurridos} meses
                    </div>
                  ) : null}
                  {ultima ? (
                    <div>Última valuación: {fmtDate(ultima.fecha)}</div>
                  ) : i.saldo_cuenta !== null && i.saldo_cuenta !== undefined ? (
                    <div>Valor según movimientos de la cuenta vinculada</div>
                  ) : null}
                  {i.beneficio_estimado ? <div>Beneficio estimado: {formatNumber(i.beneficio_estimado)}</div> : null}
                </div>
              </div>
              <div className="flex items-center gap-3 sm:justify-end">
                <div className="text-left sm:text-right">
                  <div className="text-xs text-muted-foreground">Invertido: {formatNumber(invertido)}</div>
                  <div className="font-bold">{i.moneda} {formatNumber(valor)}</div>
                  {cobraIntereses ? (
                    <div className="text-xs font-medium text-emerald-600">
                      Cobrado: {formatNumber(cobrado)}
                      {devengado > 0 && (
                        <span className="text-muted-foreground font-normal"> / {formatNumber(devengado)} devengado</span>
                      )}
                    </div>
                  ) : (
                    <div className={`text-xs font-medium ${delta >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                      {esPatrimonial ? 'Plusvalía ' : ''}{delta >= 0 ? '+' : '-'}{formatNumber(Math.abs(delta))} ({pct.toFixed(2)}%)
                    </div>
                  )}
                </div>

                {!soloLectura && <div className="flex gap-1">
                  {esManual ? (
                    <Button variant="outline" size="sm" onClick={() => setTracking(i)}>
                      <LineChart className="h-4 w-4 mr-1" /> Actualizar valor
                    </Button>
                  ) : (
                    <Button variant="ghost" size="icon" title="Seguimiento" onClick={() => setTracking(i)}>
                      <LineChart className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" title="Editar" onClick={() => openEdit(i)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Eliminar" onClick={() => setToDelete(i)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );


  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-2" />
            <p>Cargando inversiones...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader title="Inversiones" actions={soloLectura ? undefined : <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Nueva inversión</Button>} />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2"><CardDescription>Invertido</CardDescription></CardHeader>
            <CardContent className="text-xl 2xl:text-2xl font-bold tracking-tight">{formatNumber(totals.invertido)} <span className="text-sm font-semibold text-muted-foreground">{prefCurrency}</span></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Valor actual</CardDescription></CardHeader>
            <CardContent className="text-xl 2xl:text-2xl font-bold tracking-tight">{formatNumber(totals.valor)} <span className="text-sm font-semibold text-muted-foreground">{prefCurrency}</span></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Rendimiento desde el inicio</CardDescription></CardHeader>
            <CardContent>
              <div className={`text-xl 2xl:text-2xl font-bold tracking-tight flex items-center gap-2 ${totals.total >= 0 ? 'text-success' : 'text-destructive'}`}>
                {totals.total >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                {formatNumber(totals.total)} <span className="text-sm font-semibold text-muted-foreground">{prefCurrency}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Cambio de valor {formatNumber(totals.cambioValor)} · cobrado en otras cuentas {formatNumber(totals.cobradoFuera)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Cobrado este año</CardDescription></CardHeader>
            <CardContent>
              <div className="text-xl 2xl:text-2xl font-bold tracking-tight">{formatNumber(cobrosAnio)} <span className="text-sm font-semibold text-muted-foreground">{prefCurrency}</span></div>
              <p className="text-xs text-muted-foreground mt-1">Ya va incluido en el rendimiento</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="portafolio">
          <TabsList>
            <TabsTrigger value="portafolio">Portafolio</TabsTrigger>
            <TabsTrigger value="cripto">Criptomonedas</TabsTrigger>
            <TabsTrigger value="raices">Bienes raíces</TabsTrigger>
            <TabsTrigger value="empresas">Empresas</TabsTrigger>

            <TabsTrigger value="tipos">Tipos</TabsTrigger>
          </TabsList>

          <TabsContent value="portafolio" className="space-y-6">
            {pieData.length > 0 && (
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                  <CardTitle>Distribución por tipo</CardTitle>
                  <Tabs value={viewCurrency} onValueChange={(v) => setViewCurrency(v as 'MXN' | 'USD' | 'EUR')}>
                    <TabsList>
                      {(['MXN', 'USD', 'EUR'] as const).map((c) => (
                        <TabsTrigger key={c} value={c}>{c}</TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col lg:flex-row items-center gap-6">
                    <div className="h-64 w-full max-w-sm">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                            label={({ percent }) => `${(percent * 100).toFixed(1)}%`} labelLine={false} fontSize={12}>
                            {pieData.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                          </Pie>
                          <Tooltip isAnimationActive={false} formatter={(v: number) => [`${viewCurrency} ${formatNumber(v)}`, 'Valor actual']} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="w-full lg:flex-1 space-y-2">
                      {pieData.map((entry, index) => (
                        <div key={entry.name} className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                          <span className="text-sm truncate">{entry.name}</span>
                          <span className="text-xs text-muted-foreground ml-auto">{viewCurrency} {formatNumber(entry.value)}</span>
                        </div>
                      ))}
                    </div>

                  </div>
                </CardContent>
              </Card>
            )}

            {gruposPortafolio.map(renderGrupo)}


            {activas.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <p>Aún no tienes inversiones registradas.</p>
                  {!soloLectura && <Button className="mt-4" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Agregar la primera</Button>}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="cripto">
            <CriptomonedasManager />
          </TabsContent>

          <TabsContent value="raices" className="space-y-6">
            {gruposRaices.map(renderGrupo)}
            {gruposRaices.length === 0 && (
              <Card><CardContent className="py-12 text-center text-muted-foreground">Sin bienes raíces registrados.</CardContent></Card>
            )}
          </TabsContent>

          <TabsContent value="empresas" className="space-y-6">
            {gruposEmpresas.map(renderGrupo)}
            {gruposEmpresas.length === 0 && (
              <Card><CardContent className="py-12 text-center text-muted-foreground">Sin participaciones en empresas registradas.</CardContent></Card>
            )}
          </TabsContent>

          <TabsContent value="tipos">
            <InvestmentTypesManager usageCount={usageCount} />
          </TabsContent>

        </Tabs>
      </div>

      <InvestmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        types={types}
        investment={editing}
        onSave={saveInvestment}
      />

      <InvestmentTrackingDialog
        open={!!tracking}
        onOpenChange={(v) => !v && setTracking(null)}
        investment={tracking}
        valuations={valuations}
        payouts={payouts}
        onAddValuation={addValuation}
        onDeleteValuation={deleteValuation}
        onAddPayout={addPayout}
        onDeletePayout={deletePayout}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar inversión?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará "{toDelete?.nombre}" junto con sus valuaciones y cobros registrados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => { if (toDelete) await deleteInvestment(toDelete.id); setToDelete(null); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default Inversiones;
