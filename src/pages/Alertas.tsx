import { useAuth } from '@/contexts/AuthContext';
import { RUTAS_LECTORA } from '@/components/ProtectedRoute';
import { esAdmin } from '@/lib/admin';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import Layout from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAlerts } from '@/hooks/useAlerts';
import { useAppConfig } from '@/hooks/useAppConfig';
import { Alert, AlertType, ALERT_RULES } from '@/lib/finance/alerts';
import { DIAS_REVISION } from '@/lib/finance/familia';
import { CalendarClock, CreditCard, TrendingUp, X, Undo2, BellOff, ArrowRight, HeartHandshake, Bitcoin, ListChecks, CalendarCheck, IdCard } from 'lucide-react';

const TYPE_META: Record<AlertType, { label: string; icon: React.ReactNode }> = {
  pago_anual: { label: 'Pago anual', icon: <CalendarClock className="h-5 w-5" /> },
  suscripcion_sube: { label: 'Suscripción', icon: <CreditCard className="h-5 w-5" /> },
  categoria_disparada: { label: 'Gasto inusual', icon: <TrendingUp className="h-5 w-5" /> },
  familia_revision: { label: 'Familia', icon: <HeartHandshake className="h-5 w-5" /> },
  cripto_umbral: { label: 'Cripto', icon: <Bitcoin className="h-5 w-5" /> },
  checklist: { label: 'Checklist', icon: <ListChecks className="h-5 w-5" /> },
  vencimiento: { label: 'Vencimiento', icon: <CalendarCheck className="h-5 w-5" /> },
  documento: { label: 'Documento', icon: <IdCard className="h-5 w-5" /> },
};

const AlertRow = ({ alert, action, onAction, formatCurrency }: {
  alert: Alert;
  action: 'dismiss' | 'restore';
  onAction: (a: Alert) => void;
  formatCurrency: (n: number) => string;
}) => {
  const navigate = useNavigate();
  const { soloLectura } = useAuth();
  const meta = TYPE_META[alert.type];
  const isHigh = alert.severity === 'alta' && action === 'dismiss';
  return (
    <Card className={isHigh ? 'border-destructive/40' : ''}>
      <CardContent className="p-4 flex items-start gap-3">
        <div className={`p-2 rounded-lg shrink-0 ${isHigh ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
          {meta.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold truncate">{alert.title}</p>
            <Badge variant="outline" className="text-[10px]">{meta.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{alert.detail}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            {alert.amount !== undefined && (
              <span className="text-sm font-semibold tabular-nums">${formatCurrency(alert.amount)} {alert.currency}</span>
            )}
            {(!soloLectura || RUTAS_LECTORA.includes(alert.href)) && (
              <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate(alert.href)}>
                Ver <ArrowRight className="h-3 w-3 ml-1" />
              </Button>
            )}
          </div>
        </div>
        {/* La lectora ve las alertas del titular, pero descartar o restaurar es cosa de él. */}
        {!soloLectura && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground"
            title={action === 'dismiss' ? 'Descartar' : 'Restaurar'}
            onClick={() => onAction(alert)}
          >
            {action === 'dismiss' ? <X className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

const Alertas = () => {
  const { alerts, dismissedAlerts, loading, dismiss, restore } = useAlerts();
  const { formatCurrency } = useAppConfig();
  const { datosId } = useAuth();
  const [showDismissed, setShowDismissed] = useState(false);

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <PageHeader title="Alertas" subtitle={<>{esAdmin(datosId) && <>Vencimientos con sus avisos, pronto pago y subidas al renovar; </>}pagos anuales detectados a ≤{ALERT_RULES.annualDaysAhead} días o vencidos hasta 30 días antes del cierre del último mes importado, suscripciones que suben de precio, categorías cuyo gasto del último mes cerrado supera en un {Math.round((ALERT_RULES.categoryOverRatio - 1) * 100)}% su media de los 12 meses anteriores, {esAdmin(datosId) && <>la información para tu familia si lleva más de {DIAS_REVISION} días sin revisar, </>}las criptomonedas que llegan al % sobre tu precio de compra que pusiste en su alerta (Inversiones → Criptomonedas) y las tareas del Checklist cuya fecha pasó sin completarse</>} />

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
          </div>
        ) : alerts.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground flex flex-col items-center gap-2">
              <BellOff className="h-8 w-8 opacity-50" />
              <p>Sin alertas. Todo en orden.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {alerts.map(a => (
              <AlertRow key={a.key} alert={a} action="dismiss" onAction={dismiss} formatCurrency={formatCurrency} />
            ))}
          </div>
        )}

        {dismissedAlerts.length > 0 && (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setShowDismissed(v => !v)}>
              {showDismissed ? 'Ocultar' : 'Ver'} descartadas ({dismissedAlerts.length})
            </Button>
            {showDismissed && (
              <div className="space-y-3 opacity-70">
                {dismissedAlerts.map(a => (
                  <AlertRow key={a.key} alert={a} action="restore" onAction={restore} formatCurrency={formatCurrency} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Alertas;
