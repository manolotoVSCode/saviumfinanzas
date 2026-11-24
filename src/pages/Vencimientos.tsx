import { useMemo, useState } from 'react';
import Layout from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CalendarClock, Plus, TrendingUp, Wrench } from 'lucide-react';
import { HechoDialog } from '@/components/vencimientos/HechoDialog';
import { ListaPorFecha } from '@/components/vencimientos/ListaPorFecha';
import { PorConfirmar } from '@/components/vencimientos/PorConfirmar';
import { VencimientoDialog, vencimientoVacio } from '@/components/vencimientos/VencimientoDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useAnualesInactivos } from '@/hooks/useAnualesInactivos';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import { useFinanceDataSupabase } from '@/hooks/useFinanceDataSupabase';
import { useVencimientos, VencimientoNuevo } from '@/hooks/useVencimientos';
import { esAdmin } from '@/lib/admin';
import { groupAnnualPayments } from '@/lib/finance/annualPayments';
import { CurrencyCode } from '@/lib/finance/dashboardMetrics';
import { evaluarVencimientos } from '@/lib/finance/vencimientos/cierre';
import { cierresPorFijar, desdeDetectado, FilaVencimiento, filasPorFecha, PagoHistorial, totalAnual } from '@/lib/finance/vencimientos/presentacion';

/** Formulario abierto: alta (id null) o edición. */
interface Formulario { id: string | null; inicial: VencimientoNuevo; siguiente: string | null }

/**
 * Vencimientos: lo que vence, sea un vencimiento declarado o un pago anual detectado en los movimientos.
 * Sustituye a Pagos Anuales. Los amigos ven lo detectado; crear y decidir es del titular.
 */
const Vencimientos = () => {
  const { user, soloLectura } = useAuth();
  const { formatCurrency, config } = useAppConfig();
  const { convertCurrency } = useExchangeRates();
  const { categories, transactions, loading } = useFinanceDataSupabase();
  const { vencimientos, decisiones, lecturas, disponible, loading: cargandoV, error, crear, actualizar, borrar, decidir, quitarDecision, guardando } = useVencimientos();
  const { inactivos, loading: cargandoI, alternar } = useAnualesInactivos();
  const [verInactivos, setVerInactivos] = useState(false);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [hecho, setHecho] = useState<FilaVencimiento | null>(null);
  const [aBorrar, setABorrar] = useState<string | null>(null);

  const puedeEditar = esAdmin(user?.id) && !soloLectura && disponible;
  const base = (config.currency as CurrencyCode) || 'MXN';

  const datos = useMemo(() => {
    const now = new Date();
    return {
      vencimientos, inactivos, now, grupos: groupAnnualPayments(categories, transactions),
      evaluacion: evaluarVencimientos({ vencimientos, decisiones, lecturas, transacciones: transactions, hasta: now, now }),
    };
  }, [vencimientos, decisiones, lecturas, inactivos, categories, transactions]);
  const filas = useMemo(() => filasPorFecha(datos), [datos]);
  const total = useMemo(() => totalAnual(datos, (n, d) => convertCurrency(n, d as CurrencyCode, base)), [datos, convertCurrency, base]);
  const porId = useMemo(() => new Map(transactions.map(t => [t.id, t])), [transactions]);
  const visibles = filas.filter(f => verInactivos || (f.estado !== 'inactivo' && f.estado !== 'cubierto'));
  const ocultas = filas.length - filas.filter(f => f.estado !== 'inactivo' && f.estado !== 'cubierto').length;

  /** Los fallos ya los avisa el hook; aquí solo se evita cerrar el diálogo. */
  const intentar = async (op: () => Promise<unknown>, alTerminar?: () => void) => {
    try { await op(); alTerminar?.(); } catch { /* avisado */ }
  };

  const editar = (f: FilaVencimiento) => {
    const { id, archivado: _a, created_at: _c, ...inicial } = f.vencimiento!;
    const abierta = datos.evaluacion.ocurrencias.find(o => o.vencimientoId === id && o.estado !== 'cubierto' && o.estado !== 'sin_confirmar');
    setFormulario({ id, inicial, siguiente: abierta?.ocurrencia ?? null });
  };

  /** Antes de cambiar un vencimiento se fija lo que se cerró solo: si no, el cambio podría reabrirlo. */
  const cambiar = async (id: string, cambios: Partial<VencimientoNuevo>) => {
    const fijar = cierresPorFijar(id, datos.evaluacion);
    if (fijar.length > 0) await decidir(fijar);
    await actualizar({ id, ...cambios });
  };
  const guardar = (v: VencimientoNuevo) => intentar(() => (formulario!.id ? cambiar(formulario!.id, v) : crear(v)), () => setFormulario(null));

  const confirmarHecho = (fecha: string, nueva: string | null) => intentar(() => {
    const { vencimiento, ocurrencia } = hecho!;
    return nueva ? cambiar(vencimiento!.id, { fecha: nueva })
      : decidir([{ vencimiento_id: vencimiento!.id, ocurrencia: ocurrencia!.ocurrencia, tipo: 'hecho', fecha_real: fecha, transaccion_id: null }]);
  }, () => setHecho(null));

  /** Lo que se cerró solo se rechaza (si no, volvería a cerrarse); lo marcado a mano se quita. */
  const deshacer = (f: FilaVencimiento, h: PagoHistorial) => intentar(() => h.decisionId
    ? quitarDecision(h.decisionId)
    : decidir([{ vencimiento_id: f.vencimiento!.id, ocurrencia: h.ocurrencia, tipo: 'rechazado', fecha_real: null, transaccion_id: h.movimientoId }]));

  const cargando = loading || cargandoV || cargandoI;

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Vencimientos"
          subtitle="Lo que vence y lo que se paga una vez al año. Al importar tus movimientos, cada pago reconocido se cierra solo y aparece el siguiente."
          actions={puedeEditar && (
            <Button size="sm" onClick={() => setFormulario({ id: null, inicial: vencimientoVacio(base), siguiente: null })}>
              <Plus className="h-4 w-4 mr-1" />Nuevo vencimiento
            </Button>
          )}
        />

        {cargando ? (
          <div className="flex items-center justify-center h-40"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" /></div>
        ) : (
          <>
            {error && <Card><CardContent className="py-4 text-sm text-destructive">No se pudieron cargar los vencimientos. Abajo están solo los pagos anuales detectados.</CardContent></Card>}

            {(total.pagos > 0 || total.mantenimiento > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Card><CardContent className="p-4 flex items-center gap-3">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  <div><p className="text-sm text-muted-foreground">Total anual estimado</p><p className="text-2xl font-bold tabular-nums">${formatCurrency(total.pagos)} <span className="text-sm font-normal text-muted-foreground">{base} · ${formatCurrency(total.pagos / 12)} al mes</span></p></div>
                </CardContent></Card>
                {total.mantenimiento > 0 && (
                  <Card><CardContent className="p-4 flex items-center gap-3">
                    <Wrench className="h-5 w-5 text-primary" />
                    <div><p className="text-sm text-muted-foreground">Mantenimiento al año</p><p className="text-2xl font-bold tabular-nums">${formatCurrency(total.mantenimiento)} <span className="text-sm font-normal text-muted-foreground">{base}</span></p></div>
                  </CardContent></Card>
                )}
              </div>
            )}

            {puedeEditar && (
              <PorConfirmar
                evaluacion={datos.evaluacion} vencimientos={vencimientos} transacciones={porId} formatCurrency={formatCurrency} guardando={guardando}
                onDecidir={ds => intentar(() => decidir(ds))}
              />
            )}

            {ocultas > 0 && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch checked={verInactivos} onCheckedChange={setVerInactivos} />Ver cubiertos e inactivos ({ocultas})
              </label>
            )}

            {visibles.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground flex flex-col items-center gap-2">
                  <CalendarClock className="h-8 w-8 opacity-50" />
                  <p>No hay nada por vencer.</p>
                  <p className="text-sm">Para detectar pagos anuales, marca «Seguimiento anual» en las subcategorías de gasto (Configuración → Categorías).</p>
                </CardContent>
              </Card>
            ) : (
              <ListaPorFecha
                filas={visibles} transacciones={porId} formatCurrency={formatCurrency} puedeEditar={puedeEditar}
                onEditar={editar} onHecho={setHecho} onAlternar={f => alternar(f.id)} onDeshacer={deshacer}
                onConvertir={f => setFormulario({ id: null, inicial: desdeDetectado(f.grupo!), siguiente: null })}
              />
            )}
          </>
        )}
      </div>

      {formulario && (
        <VencimientoDialog
          key={formulario.id ?? 'nuevo'} inicial={formulario.inicial} siguiente={formulario.siguiente} editando={formulario.id !== null}
          categorias={categories} guardando={guardando} onCancelar={() => setFormulario(null)} onGuardar={guardar}
          onBorrar={formulario.id ? () => setABorrar(formulario.id) : undefined}
        />
      )}
      {hecho && <HechoDialog fila={hecho} guardando={guardando} onCancelar={() => setHecho(null)} onConfirmar={confirmarHecho} />}

      <AlertDialog open={aBorrar !== null} onOpenChange={o => !o && setABorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar este vencimiento?</AlertDialogTitle>
            <AlertDialogDescription>Se pierden sus avisos y lo que confirmaste. Tus movimientos no se tocan. No se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { const id = aBorrar; setABorrar(null); if (id) intentar(() => borrar(id), () => setFormulario(null)); }}
            >
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default Vencimientos;
