import { useMemo, useState } from 'react';
import { Droplet, FileText, LayoutGrid, ListChecks, Rows3, Search, Pencil, Plus, Share2, Trash2, UserPlus, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { filtrarDocumentos, paisesDe } from '@/lib/documentos/buscar';
import { Card, CardContent } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CompartirDialog } from '@/components/documentos/CompartirDialog';
import { DocumentoDialog } from '@/components/documentos/DocumentoDialog';
import { PersonaDialog } from '@/components/documentos/PersonaDialog';
import { ESTILO_CATEGORIA, TarjetaDocumento } from '@/components/documentos/TarjetaDocumento';
import { cn } from '@/lib/utils';
import { estadoVigencia } from '@/lib/documentos/vigencia';
import { VisorArchivo } from '@/components/documentos/VisorArchivo';
import { TablaDocumentos } from '@/components/documentos/TablaDocumentos';
import { useDocumentos } from '@/hooks/useDocumentos';
import { Categoria, CATEGORIAS, categoriaDe, Documento, ORDEN_TIPOS, PARENTESCOS, Persona, tituloDocumento } from '@/lib/documentos/tipos';

const CLAVE_VISTA = 'savium.documentos.vista';

/** Color estable por persona, por su posición en la familia. */
const TONOS = ['bg-sky-600', 'bg-violet-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-teal-600'];

function Iniciales({ persona, className }: { persona: Persona; className?: string }) {
  const partes = persona.nombre.trim().split(/\s+/);
  const ini = (partes[0]?.[0] ?? '') + (partes.length > 2 ? partes[partes.length - 2][0] : partes[1]?.[0] ?? '');
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center rounded-full font-semibold text-white', TONOS[persona.orden % TONOS.length], className)}>
      {ini.toUpperCase()}
    </span>
  );
}

const edad = (nacimiento: string, hoy: Date) => {
  const [a, m, d] = nacimiento.split('-').map(Number);
  let anios = hoy.getFullYear() - a;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) anios--;
  if (anios >= 1) return `${anios} año${anios === 1 ? '' : 's'}`;
  const meses = Math.max(0, (hoy.getFullYear() - a) * 12 + hoy.getMonth() + 1 - m - (hoy.getDate() < d ? 1 : 0));
  return `${meses} mes${meses === 1 ? '' : 'es'}`;
};

interface FichaProps { activa: boolean; onClick: () => void; titulo: string; detalle: string; persona?: Persona; alerta?: boolean }

/** Selector de persona: con muchos documentos por persona, ver de uno en uno evita desplazarse. */
function FichaPersona({ activa, onClick, titulo, detalle, persona, alerta }: FichaProps) {
  return (
    <button type="button" role="tab" aria-selected={activa} onClick={onClick}
      className={cn('flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-left transition-colors',
        activa ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
      {persona ? <Iniciales persona={persona} className="h-8 w-8 text-xs" /> : <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-muted"><FileText className="h-4 w-4 text-muted-foreground" /></span>}
      <span className="leading-tight">
        <span className="flex items-center gap-1.5 text-sm font-medium">{titulo}{alerta && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label="Tiene documentos por renovar" />}</span>
        <span className="block text-xs text-muted-foreground">{detalle}</span>
      </span>
    </button>
  );
}

type Borrado = { clase: 'documento'; doc: Documento } | { clase: 'persona'; persona: Persona; cuantos: number };

/**
 * Documentos de la familia: números para copiar con un clic, fotos encuadradas y envío por correo o WhatsApp.
 * Solo el administrador (ruta soloAdmin); las lectoras no tienen acceso ni en la base.
 */
const Documentos = () => {
  const { personas, documentos, disponible, loading, guardarPersona, borrarPersona, guardarDocumento, borrarDocumento, fijar, guardando } = useDocumentos();
  const hoy = useMemo(() => new Date(), []);
  const [persona, setPersona] = useState<{ abierta: boolean; actual: Persona | null }>({ abierta: false, actual: null });
  const [editor, setEditor] = useState<{ abierto: boolean; doc: Documento | null; personaId?: string }>({ abierto: false, doc: null });
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [aCompartir, setACompartir] = useState<Documento[]>([]);
  const [visor, setVisor] = useState<{ doc: Documento; i: number } | null>(null);
  const [borrado, setBorrado] = useState<Borrado | null>(null);
  /** Persona elegida arriba; null = toda la familia. */
  const [filtro, setFiltro] = useState<string | null>(null);
  /** Modo «seleccionar varios»: casillas a la vista para compartir juntos. */
  const [eligiendo, setEligiendo] = useState(false);
  const modoSeleccion = eligiendo || seleccion.size > 0;
  const terminarSeleccion = () => { setSeleccion(new Set()); setEligiendo(false); };

  /** Fichas o tabla; se recuerda en este navegador. */
  const [vista, setVistaEstado] = useState<'fichas' | 'tabla'>(() => (localStorage.getItem(CLAVE_VISTA) === 'tabla' ? 'tabla' : 'fichas'));
  const setVista = (v: 'fichas' | 'tabla') => { setVistaEstado(v); localStorage.setItem(CLAVE_VISTA, v); };
  const [texto, setTexto] = useState('');
  const [pais, setPais] = useState<string | null>(null);
  const paises = useMemo(() => paisesDe(documentos), [documentos]);
  const filtrando = texto.trim() !== '' || pais !== null;
  const visibles = useMemo(() => filtrarDocumentos(documentos, personas, texto, pais), [documentos, personas, texto, pais]);

  const porPersona = useMemo(() => {
    // Fijados primero; después, el orden de los tipos.
    const orden = (d: Documento) => (d.fijado ? 0 : 1000) + ORDEN_TIPOS.indexOf(d.tipo);
    return personas.map(p => ({ persona: p, docs: visibles.filter(d => d.persona_id === p.id).sort((a, b) => orden(a) - orden(b)) }));
  }, [personas, visibles]);

  const alternar = (id: string, v: boolean) => setSeleccion(prev => {
    const s = new Set(prev);
    if (v) s.add(id); else s.delete(id);
    return s;
  });
  // En el orden de la pantalla: por persona y, dentro, por tipo.
  const compartirSeleccion = () => setACompartir(porPersona.flatMap(g => g.docs).filter(d => seleccion.has(d.id))
    .concat(documentos.filter(d => seleccion.has(d.id) && !visibles.includes(d))));

  const confirmarBorrado = async () => {
    if (!borrado) return;
    if (borrado.clase === 'documento') await borrarDocumento(borrado.doc);
    else await borrarPersona(borrado.persona.id);
    setBorrado(null);
  };

  return (
    <Layout>
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Documentos"
          subtitle="Identificaciones, viajes, números oficiales y cuentas bancarias de la familia. Un clic copia el número."
          actions={disponible && <>
            <Button variant={modoSeleccion ? 'secondary' : 'outline'} size="sm" disabled={documentos.length === 0} onClick={() => (modoSeleccion ? terminarSeleccion() : setEligiendo(true))}>
              <ListChecks className="h-4 w-4 mr-1" />{modoSeleccion ? 'Terminar selección' : 'Seleccionar varios'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPersona({ abierta: true, actual: null })}><UserPlus className="h-4 w-4 mr-1" />Persona</Button>
            <Button size="sm" disabled={personas.length === 0} onClick={() => setEditor({ abierto: true, doc: null })}><Plus className="h-4 w-4 mr-1" />Documento</Button>
          </>}
        />

        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : !disponible ? (
          <Card><CardContent className="pt-6 text-sm text-muted-foreground">
            Falta preparar la base de datos para guardar documentos (migración «documentos»). Mientras tanto esta pantalla no guarda nada.
          </CardContent></Card>
        ) : personas.length === 0 ? (
          <Card><CardContent className="pt-6 flex flex-col items-center gap-3 text-center">
            <FileText className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground max-w-sm">Empieza por añadirte a ti y a tu familia. Después, a cada uno sus documentos.</p>
            <Button onClick={() => setPersona({ abierta: true, actual: null })}><UserPlus className="h-4 w-4 mr-2" />Añadir persona</Button>
          </CardContent></Card>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar: pasaporte, CLABE, un número…" aria-label="Buscar documentos" className="pl-9" />
              </div>
              <div role="radiogroup" aria-label="Vista" className="inline-flex rounded-lg bg-muted p-1 gap-1 sm:order-last sm:ml-auto">
                {([['fichas', 'Fichas', LayoutGrid], ['tabla', 'Tabla', Rows3]] as const).map(([v, t, I]) => (
                  <button key={v} type="button" role="radio" aria-checked={vista === v} onClick={() => setVista(v)}
                    className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors', vista === v ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                    <I className="h-4 w-4" aria-hidden />{t}
                  </button>
                ))}
              </div>
              {paises.length > 1 && (
                <div role="group" aria-label="País" className="flex flex-wrap gap-1.5">
                  {[null, ...paises].map(p => (
                    <button key={p ?? 'todos'} type="button" aria-pressed={pais === p} onClick={() => setPais(p)}
                      className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors', pais === p ? 'border-primary bg-primary/10 font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                      {p ?? 'Todos los países'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {personas.length > 1 && (
              <div role="tablist" aria-label="De quién" className="flex flex-wrap gap-2">
                <FichaPersona activa={filtro === null} onClick={() => setFiltro(null)} titulo="Toda la familia" detalle={`${visibles.length} documento${visibles.length === 1 ? '' : 's'}`} />
                {porPersona.map(({ persona: p, docs }) => (
                  <FichaPersona key={p.id} activa={filtro === p.id} onClick={() => setFiltro(p.id)} persona={p} titulo={p.nombre.split(' ')[0]}
                    detalle={`${docs.length} documento${docs.length === 1 ? '' : 's'}`} alerta={docs.some(d => ['vencido', 'por_vencer'].includes(estadoVigencia(d, hoy)))} />
                ))}
              </div>
            )}

            {filtrando && visibles.length === 0 && (
              <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nada coincide con la búsqueda. Prueba con otra palabra o con «Todos los países».</p>
            )}

            {porPersona.filter(({ persona: p, docs }) => (filtro === null || filtro === p.id) && (!filtrando || docs.length > 0)).map(({ persona: p, docs }) => (
              <section key={p.id} className="space-y-4" aria-labelledby={`persona-${p.id}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <Iniciales persona={p} className="h-11 w-11 text-base" />
                  <div className="min-w-0">
                    <h2 id={`persona-${p.id}`} className="text-lg font-semibold leading-tight">{p.nombre}</h2>
                    <p className="text-sm text-muted-foreground">
                      {PARENTESCOS[p.parentesco]}{p.nacimiento ? `, ${edad(p.nacimiento, hoy)}` : ''}
                    </p>
                  </div>
                  {p.tipo_sangre && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300" title="Tipo de sangre">
                      <Droplet className="h-3.5 w-3.5" aria-hidden />{p.tipo_sangre}
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    {modoSeleccion && docs.length > 0 && (() => {
                      const todos = docs.every(d => seleccion.has(d.id));
                      return (
                        <Button variant="ghost" size="sm" onClick={() => setSeleccion(prev => {
                          const s = new Set(prev);
                          docs.forEach(d => (todos ? s.delete(d.id) : s.add(d.id)));
                          return s;
                        })}>{todos ? 'Quitar sus documentos' : `Elegir sus ${docs.length}`}</Button>
                      );
                    })()}
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Editar a ${p.nombre}`} onClick={() => setPersona({ abierta: true, actual: p })}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Borrar a ${p.nombre}`} onClick={() => setBorrado({ clase: 'persona', persona: p, cuantos: docs.length })}><Trash2 className="h-4 w-4" /></Button>
                    <Button variant="outline" size="sm" onClick={() => setEditor({ abierto: true, doc: null, personaId: p.id })}><Plus className="h-4 w-4 mr-1" />Documento</Button>
                  </div>
                </div>
                {docs.length === 0 ? (
                  <button type="button" onClick={() => setEditor({ abierto: true, doc: null, personaId: p.id })}
                    className="w-full rounded-2xl border-2 border-dashed p-6 text-sm text-muted-foreground hover:border-primary hover:text-foreground">
                    Añade su primer documento: pasaporte, identificación o un número que uses a menudo
                  </button>
                ) : vista === 'tabla' ? (
                  <TablaDocumentos docs={docs} hoy={hoy} modoSeleccion={modoSeleccion} seleccion={seleccion} onSeleccionar={alternar}
                    onVer={d => setVisor({ doc: d, i: 0 })} onEditar={d => setEditor({ abierto: true, doc: d })} onCompartir={d => setACompartir([d])} />
                ) : (
                  (Object.keys(CATEGORIAS) as Categoria[]).map(cat => {
                    const deCat = docs.filter(d => categoriaDe(d.tipo) === cat);
                    if (deCat.length === 0) return null;
                    const { Icono } = ESTILO_CATEGORIA[cat];
                    return (
                      <div key={cat} className="space-y-2">
                        <h3 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground"><Icono className="h-4 w-4" aria-hidden />{CATEGORIAS[cat].titulo}</h3>
                        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
                          {deCat.map(d => (
                            <TarjetaDocumento
                              key={d.id}
                              doc={d}
                              hoy={hoy}
                              seleccionado={seleccion.has(d.id)}
                              modoSeleccion={modoSeleccion}
                              onSeleccionar={v => alternar(d.id, v)}
                              onVer={ruta => setVisor({ doc: d, i: Math.max(0, d.archivos.indexOf(ruta)) })}
                              onEditar={() => setEditor({ abierto: true, doc: d })}
                              onCompartir={() => setACompartir([d])}
                              onFijar={() => fijar({ id: d.id, fijado: !d.fijado })}
                              onBorrar={() => setBorrado({ clase: 'documento', doc: d })}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            ))}
          </>
        )}
      </div>

      {modoSeleccion && (
        <div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 vidrio rounded-full px-4 py-2 flex items-center gap-3 shadow-lg">
          <span className="text-sm">{seleccion.size === 0 ? 'Marca los documentos o números a enviar juntos' : `${seleccion.size} seleccionado${seleccion.size === 1 ? '' : 's'}`}</span>
          <Button size="sm" disabled={seleccion.size === 0} onClick={compartirSeleccion}><Share2 className="h-4 w-4 mr-1" />Compartir juntos</Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Terminar selección" onClick={terminarSeleccion}><X className="h-4 w-4" /></Button>
        </div>
      )}

      <PersonaDialog abierto={persona.abierta} persona={persona.actual} guardando={guardando}
        onGuardar={guardarPersona} onCerrar={() => setPersona({ abierta: false, actual: null })} />
      <DocumentoDialog abierto={editor.abierto} documento={editor.doc} personas={personas} personaInicial={editor.personaId} guardando={guardando}
        onGuardar={(id, datos, archivos) => guardarDocumento({ id, datos, archivos })} onCerrar={() => setEditor({ abierto: false, doc: null })} />
      <CompartirDialog documentos={aCompartir} personas={personas} onCerrar={() => setACompartir([])} />
      <VisorArchivo titulo={visor ? tituloDocumento(visor.doc) : undefined} rutas={visor?.doc.archivos ?? []} inicial={visor?.i ?? 0} onCerrar={() => setVisor(null)} />

      <AlertDialog open={!!borrado} onOpenChange={a => !a && setBorrado(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {borrado?.clase === 'documento' ? `¿Borrar ${tituloDocumento(borrado.doc)}?` : `¿Borrar a ${borrado?.clase === 'persona' ? borrado.persona.nombre : ''}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {borrado?.clase === 'persona' && borrado.cuantos > 0
                ? `Se borran también sus ${borrado.cuantos} documento${borrado.cuantos === 1 ? '' : 's'} y las fotos. No se puede deshacer.`
                : 'Se borran los datos y las fotos. No se puede deshacer.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarBorrado} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Borrar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default Documentos;
