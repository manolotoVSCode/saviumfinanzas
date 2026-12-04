import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TrendingUp, TrendingDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface DashboardKPIsProps {
  selectedMonth: number;
  selectedMonthYear: number;
  selectedYear: number;
  onMonthChange: (month: number) => void;
  onMonthYearChange: (year: number) => void;
  onYearChange: (year: number) => void;
  availableYears: number[];
  filteredMetrics: {
    ingresosMes: number;
    gastosMes: number;
    balanceMes: number;
    reembolsosMes: number;
    ingresosAnio: number;
    gastosAnio: number;
    balanceAnio: number;
    reembolsosAnio: number;
    cambioIngresosMes: number;
    cambioGastosMes: number;
    cambioIngresosAnio: number;
    cambioGastosAnio: number;
    balanceMesAnterior: number;
    balanceAnioAnterior: number;
  };
  selectedCurrency: string;
  formatCurrency: (amount: number, currency: string) => string;
}

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export const DashboardKPIs = ({
  selectedMonth,
  selectedMonthYear,
  selectedYear,
  onMonthChange,
  onMonthYearChange,
  onYearChange,
  availableYears,
  filteredMetrics,
  selectedCurrency,
  formatCurrency,
}: DashboardKPIsProps) => {

  const navigateMonth = (direction: -1 | 1) => {
    let newMonth = selectedMonth + direction;
    let newYear = selectedMonthYear;
    if (newMonth < 0) { newMonth = 11; newYear--; }
    if (newMonth > 11) { newMonth = 0; newYear++; }
    onMonthChange(newMonth);
    onMonthYearChange(newYear);
  };

  const cambioBalanceMes = filteredMetrics.balanceMesAnterior !== 0
    ? ((filteredMetrics.balanceMes - filteredMetrics.balanceMesAnterior) / Math.abs(filteredMetrics.balanceMesAnterior)) * 100
    : 0;

  const cambioBalanceAnio = filteredMetrics.balanceAnioAnterior !== 0
    ? ((filteredMetrics.balanceAnio - filteredMetrics.balanceAnioAnterior) / Math.abs(filteredMetrics.balanceAnioAnterior)) * 100
    : 0;

  const ChangeIndicator = ({ value, invertColor = false }: { value: number; invertColor?: boolean }) => {
    if (value === 0) return null;
    const isPositive = value > 0;
    const color = invertColor
      ? (isPositive ? 'text-destructive' : 'text-success')
      : (isPositive ? 'text-success' : 'text-destructive');
    return (
      <span className={`flex items-center gap-0.5 text-xs font-medium ${color}`}>
        {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        <span className="tabular-nums">{Math.abs(value).toFixed(1)}%</span>
      </span>
    );
  };

  // Cifras en color neutro: el color queda para la variación y para un balance negativo.
  const Cifra = ({ etiqueta, monto, cambio, invertColor = false }: { etiqueta: string; monto: number; cambio: number; invertColor?: boolean }) => (
    <div className="px-3 first:pl-0 last:pr-0 text-center">
      <p className="text-xs text-muted-foreground mb-1">{etiqueta}</p>
      <p className={`text-sm sm:text-base font-semibold tabular-nums ${monto < 0 ? 'text-destructive' : ''}`}>{formatCurrency(monto, selectedCurrency)}</p>
      <div className="flex justify-center min-h-4"><ChangeIndicator value={cambio} invertColor={invertColor} /></div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Selector de período mensual */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigateMonth(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-semibold text-sm min-w-[120px] text-center">
                {MONTHS[selectedMonth]} {selectedMonthYear}
              </span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigateMonth(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <span className="text-xs text-muted-foreground">vs mes anterior</span>
          </div>
          <div className="grid grid-cols-3 divide-x">
            <Cifra etiqueta="Ingresos" monto={filteredMetrics.ingresosMes} cambio={filteredMetrics.cambioIngresosMes} />
            <Cifra etiqueta="Gastos" monto={filteredMetrics.gastosMes} cambio={filteredMetrics.cambioGastosMes} invertColor />
            <Cifra etiqueta="Balance" monto={filteredMetrics.balanceMes} cambio={cambioBalanceMes} />
          </div>
        </CardContent>
      </Card>

      {/* Selector de período anual */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onYearChange(selectedYear - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-semibold text-sm min-w-[60px] text-center">
                {selectedYear}
              </span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onYearChange(selectedYear + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <span className="text-xs text-muted-foreground">vs {selectedYear - 1}</span>
          </div>
          <div className="grid grid-cols-3 divide-x">
            <Cifra etiqueta="Ingresos" monto={filteredMetrics.ingresosAnio} cambio={filteredMetrics.cambioIngresosAnio} />
            <Cifra etiqueta="Gastos" monto={filteredMetrics.gastosAnio} cambio={filteredMetrics.cambioGastosAnio} invertColor />
            <Cifra etiqueta="Balance" monto={filteredMetrics.balanceAnio} cambio={cambioBalanceAnio} />
          </div>
          {filteredMetrics.ingresosAnio > 0 && (() => {
            const tasa = ((filteredMetrics.ingresosAnio - filteredMetrics.gastosAnio) / filteredMetrics.ingresosAnio) * 100;
            return (
              <p className="mt-3 pt-3 border-t text-center text-xs text-muted-foreground">
                Tasa de ahorro del año:{' '}
                <span className={`font-semibold tabular-nums ${tasa < 0 ? 'text-destructive' : 'text-foreground'}`}>
                  {tasa.toFixed(1)}%
                </span>
              </p>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
};
