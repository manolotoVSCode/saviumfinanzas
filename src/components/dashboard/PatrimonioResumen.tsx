import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import { computeNetWorthHistory } from '@/lib/finance/netWorthHistory';
import { separarPatrimonio } from '@/lib/finance/patrimonio';
import type { CurrencyCode } from '@/lib/finance/dashboardMetrics';
import type { Account, DashboardMetrics, Transaction } from '@/types/finance';

interface PatrimonioResumenProps {
  metrics: DashboardMetrics;
  accounts: Account[];
  transactions: Transaction[];
  currency: CurrencyCode;
}

type ClaveActivo = 'efectivoBancos' | 'inversiones' | 'empresasPrivadas' | 'bienRaiz';
type ClavePasivo = 'tarjetasCredito' | 'hipoteca';

interface Rubro<K extends string> {
  clave: K;
  nombre: string;
  tipos: string[];
  color: string;
}

// Mismos tipos de cuenta que la vista patrimonio_por_divisa y netWorthHistory.
const RUBROS_ACTIVO: Rubro<ClaveActivo>[] = [
  { clave: 'efectivoBancos', nombre: 'Efectivo y bancos', tipos: ['Efectivo', 'Banco', 'Ahorros', 'Líquido'], color: 'bg-success' },
  { clave: 'inversiones', nombre: 'Inversiones', tipos: ['Inversiones'], color: 'bg-success/70' },
  { clave: 'empresasPrivadas', nombre: 'Empresas privadas', tipos: ['Empresa Propia'], color: 'bg-success/45' },
  { clave: 'bienRaiz', nombre: 'Bienes raíces', tipos: ['Bien Raíz'], color: 'bg-success/25' },
];

const RUBROS_PASIVO: Rubro<ClavePasivo>[] = [
  { clave: 'tarjetasCredito', nombre: 'Tarjetas de crédito', tipos: ['Tarjeta de Crédito'], color: 'bg-destructive/50' },
  { clave: 'hipoteca', nombre: 'Hipotecas', tipos: ['Hipoteca'], color: 'bg-destructive' },
];

const DIVISAS: CurrencyCode[] = ['MXN', 'USD', 'EUR'];
const TIPOS_DISPONIBLE = new Set(['Efectivo', 'Banco', 'Ahorros', 'Líquido', 'Inversiones', 'Tarjeta de Crédito']);

const fmt = (amount: number, currency: string, decimals = 0) =>
  `${new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount)} ${currency}`;

const pct = (parte: number, total: number) => (total > 0 ? (parte / total) * 100 : 0);

interface TarjetaRubrosProps<K extends string> {
  titulo: string;
  total: number;
  currency: CurrencyCode;
  rubros: Rubro<K>[];
  consolidado: Record<K, number>;
  porMoneda: Record<CurrencyCode, Record<K, number>>;
  cuentas: (rubro: Rubro<K>) => Account[];
  tono: 'success' | 'destructive';
  pie?: React.ReactNode;
}

function TarjetaRubros<K extends string>({ titulo, total, currency, rubros, consolidado, porMoneda, cuentas, tono, pie }: TarjetaRubrosProps<K>) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const visibles = rubros.filter(r => consolidado[r.clave] > 0);

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-semibold">{titulo}</h3>
          <span className={`text-lg font-bold tabular-nums ${tono === 'success' ? 'text-success' : 'text-destructive'}`}>{fmt(total, currency)}</span>
        </div>

        {visibles.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin {titulo.toLowerCase()} registrados.</p>
        ) : (
          <>
            <div className="flex h-2 rounded-full overflow-hidden mb-3 bg-muted" aria-hidden="true">
              {visibles.map(r => (
                <div key={r.clave} className={r.color} style={{ width: `${pct(consolidado[r.clave], total)}%` }} />
              ))}
            </div>

            <div className="divide-y">
              {visibles.map(r => {
                const lista = cuentas(r);
                const monedas = DIVISAS.filter(d => porMoneda[d][r.clave] > 0);
                const isOpen = abierto === r.clave;
                return (
                  <Collapsible key={r.clave} open={isOpen} onOpenChange={o => setAbierto(o ? r.clave : null)}>
                    <CollapsibleTrigger className="w-full py-2 text-left group" disabled={lista.length === 0}>
                      <div className="flex items-center gap-2 text-sm">
                        <span className={`h-2.5 w-2.5 rounded-sm shrink-0 ${r.color}`} aria-hidden="true" />
                        <span className="flex-1 min-w-0 truncate">{r.nombre}</span>
                        <span className="font-medium tabular-nums">{fmt(consolidado[r.clave], currency)}</span>
                        <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                          {Math.round(pct(consolidado[r.clave], total))}%
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 ${lista.length === 0 ? 'invisible' : ''}`}
                          aria-hidden="true"
                        />
                      </div>
                      {(monedas.length > 1 || (monedas.length === 1 && monedas[0] !== currency)) && (
                        <div className="flex flex-wrap gap-1.5 mt-1 pl-[18px]">
                          {monedas.map(d => (
                            <span key={d} className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground tabular-nums">
                              {fmt(porMoneda[d][r.clave], d)}
                            </span>
                          ))}
                        </div>
                      )}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <ul className={`mb-2 ml-[18px] pl-3 space-y-1 border-l-2 ${tono === 'success' ? 'border-success/30' : 'border-destructive/30'}`}>
                        {lista.map(c => (
                          <li key={c.id} className="flex justify-between gap-2 text-xs py-0.5">
                            <span className="text-muted-foreground truncate">{c.nombre}</span>
                            <span className="font-medium tabular-nums">{fmt(Math.abs(c.saldoActual), c.divisa, 2)}</span>
                          </li>
                        ))}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>
          </>
        )}
        {pie}
      </CardContent>
    </Card>
  );
}

/** Franja de patrimonio neto y tarjetas de activos y pasivos abiertas por tipo. */
export const PatrimonioResumen = ({ metrics, accounts, transactions, currency }: PatrimonioResumenProps) => {
  const { convertCurrency } = useExchangeRates();
  const { activos, pasivos, patrimonioNeto } = metrics;

  // Disponible: lo que no hay que vender (efectivo, bancos e inversiones menos tarjetas).
  // Inmuebles con su hipoteca y empresas privadas van aparte.
  const { disponible, inmueblesNetos, empresas } = separarPatrimonio(metrics);

  // Cambio del disponible contra el cierre del mes anterior, con el mismo método que el informe de patrimonio.
  const cambio = useMemo(() => {
    const liquidas = accounts.filter(c => TIPOS_DISPONIBLE.has(c.tipo));
    const puntos = computeNetWorthHistory(liquidas, transactions, convertCurrency, currency, new Date(), 2);
    if (puntos.length < 2) return null;
    return { valor: puntos[1].patrimonio - puntos[0].patrimonio, desde: puntos[0].label };
  }, [accounts, transactions, convertCurrency, currency]);

  const cuentasActivo = (r: Rubro<ClaveActivo>) =>
    accounts.filter(c => r.tipos.includes(c.tipo) && c.vendida !== true && c.saldoActual > 0);
  const cuentasPasivo = (r: Rubro<ClavePasivo>) =>
    accounts.filter(c => r.tipos.includes(c.tipo) && c.saldoActual < 0);

  return (
    <section className="space-y-4" aria-label="Patrimonio">
      <Card className="border-primary/30">
        <CardContent className="pt-5 pb-4">
          <div className="grid grid-cols-3 sm:grid-cols-[1.6fr_1fr_1fr_1fr] gap-3 sm:gap-4 items-end">
            <div className="col-span-3 sm:col-span-1">
              <p className="text-sm text-muted-foreground">Patrimonio disponible</p>
              <p className={`text-3xl font-bold tabular-nums ${disponible < 0 ? 'text-destructive' : ''}`}>
                {fmt(disponible, currency)}
              </p>
              {cambio && Math.round(cambio.valor) !== 0 && (
                <p className={`flex items-center gap-1 text-sm ${cambio.valor > 0 ? 'text-success' : 'text-destructive'}`}>
                  {cambio.valor > 0 ? <TrendingUp className="h-4 w-4" aria-hidden="true" /> : <TrendingDown className="h-4 w-4" aria-hidden="true" />}
                  {cambio.valor > 0 ? '+' : '−'}{fmt(Math.abs(cambio.valor), currency)} vs cierre de {cambio.desde}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">Efectivo, bancos e inversiones menos tarjetas</p>
            </div>
            <div className="rounded-lg bg-muted/50 border p-3 min-w-0">
              <p className="text-xs text-muted-foreground">Inmuebles netos</p>
              <p className="text-base sm:text-lg font-bold tabular-nums truncate">{fmt(inmueblesNetos, currency)}</p>
              <p className="text-[11px] text-muted-foreground truncate">Valor menos hipoteca</p>
            </div>
            <div className="rounded-lg bg-muted/50 border p-3 min-w-0">
              <p className="text-xs text-muted-foreground">Empresas</p>
              <p className="text-base sm:text-lg font-bold tabular-nums truncate">{fmt(empresas, currency)}</p>
              <p className="text-[11px] text-muted-foreground truncate">Participaciones</p>
            </div>
            <div className="rounded-lg border border-primary/30 p-3 min-w-0">
              <p className="text-xs text-muted-foreground">Patrimonio total</p>
              <p className={`text-base sm:text-lg font-bold tabular-nums truncate ${patrimonioNeto < 0 ? 'text-destructive' : ''}`}>{fmt(patrimonioNeto, currency)}</p>
              <p className="text-[11px] text-muted-foreground truncate">Suma de los tres</p>
            </div>
          </div>
          <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
            <span>Consolidado en {currency} con tasas de hoy</span>
            <Link to="/informes?tab=patrimonio" className="flex items-center gap-1 text-primary hover:underline">
              Ver evolución <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <TarjetaRubros
          titulo="Activos"
          total={activos.total}
          currency={currency}
          rubros={RUBROS_ACTIVO}
          consolidado={activos}
          porMoneda={metrics.activosPorMoneda}
          cuentas={cuentasActivo}
          tono="success"
        />
        <TarjetaRubros
          titulo="Pasivos"
          total={pasivos.total}
          currency={currency}
          rubros={RUBROS_PASIVO}
          consolidado={pasivos}
          porMoneda={metrics.pasivosPorMoneda}
          cuentas={cuentasPasivo}
          tono="destructive"
          pie={activos.total > 0 && pasivos.total > 0 && (
            <p className="mt-3 pt-3 border-t text-xs text-muted-foreground">
              Deuda sobre activos: {Math.round(pct(pasivos.total, activos.total))}%
            </p>
          )}
        />
      </div>
    </section>
  );
};
