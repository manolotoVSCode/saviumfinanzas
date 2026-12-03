import { PageHeader } from '@/components/PageHeader';
import Layout from '@/components/Layout';
import { useFinanceDataSupabase } from '@/hooks/useFinanceDataSupabase';
import { useAppConfig } from '@/hooks/useAppConfig';
import { MonthlyIncomeComparison } from '@/components/MonthlyIncomeComparison';
import { MonthlyExpenseComparison } from '@/components/MonthlyExpenseComparison';
import { NetWorthHistoryReport } from '@/components/NetWorthHistoryReport';
import { Dashboard as DashboardComponent } from '@/components/Dashboard';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const Informes = () => {
  const financeData = useFinanceDataSupabase();
  const { formatCurrency, config } = useAppConfig();
  const [searchParams] = useSearchParams();
  const TABS = ['categorias', 'comparativo-ingresos', 'comparativo-gastos', 'patrimonio'];
  const tabPedida = searchParams.get('tab') ?? (searchParams.get('expandCat') ? 'categorias' : null);
  const tabInicial = tabPedida && TABS.includes(tabPedida) ? tabPedida : 'categorias';

  if (financeData.loading) {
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

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">

        <PageHeader title="Informes Financieros" subtitle={<>Reportes detallados de tu situación financiera</>} />

        <Tabs defaultValue={tabInicial} className="w-full">
          <TabsList className="flex flex-wrap w-full justify-center gap-2 h-auto p-2 bg-muted rounded-lg">
            <TabsTrigger value="categorias" className="flex-1 min-w-[160px] text-xs sm:text-sm px-3 py-2">
              Categorías
            </TabsTrigger>
            <TabsTrigger value="comparativo-ingresos" className="flex-1 min-w-[160px] text-xs sm:text-sm px-3 py-2">
              Comparativo de Ingresos
            </TabsTrigger>
            <TabsTrigger value="comparativo-gastos" className="flex-1 min-w-[160px] text-xs sm:text-sm px-3 py-2">
              Comparativo de Gastos
            </TabsTrigger>
            <TabsTrigger value="patrimonio" className="flex-1 min-w-[160px] text-xs sm:text-sm px-3 py-2">
              Patrimonio Neto
            </TabsTrigger>
          </TabsList>

          <TabsContent value="categorias" className="space-y-4">
            <DashboardComponent
              seccion="categorias"
              metrics={financeData.dashboardMetrics}
              formatCurrency={formatCurrency}
              currencyCode={config.currency}
              transactions={financeData.transactions}
              accounts={financeData.accounts}
            />
          </TabsContent>

          <TabsContent value="comparativo-ingresos" className="space-y-4">
            <MonthlyIncomeComparison
              transactions={financeData.transactions}
              categories={financeData.categories}
              formatCurrency={formatCurrency}
            />
          </TabsContent>

          <TabsContent value="comparativo-gastos" className="space-y-4">
            <MonthlyExpenseComparison
              transactions={financeData.transactions}
              categories={financeData.categories}
              formatCurrency={formatCurrency}
            />
          </TabsContent>

          <TabsContent value="patrimonio" className="space-y-4">
            <NetWorthHistoryReport
              accounts={financeData.accounts}
              transactions={financeData.transactions}
              formatCurrency={formatCurrency}
            />
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default Informes;
