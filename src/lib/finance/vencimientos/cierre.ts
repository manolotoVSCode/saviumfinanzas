import { Transaction } from '@/types/finance';
import { finMesAnterior, toFechaISO } from '../fechas';
import { diasEntre, ocurrenciasFijas, proximaPorUltimaVez, sumarDias, ventana } from './ocurrencias';
import { Decision, LecturaKm, REGLAS, Vencimiento } from './tipos';

export type EstadoOcurrencia = 'cubierto' | 'proximo' | 'pendiente_importar' | 'vencido' | 'sin_confirmar' | 'por_confirmar';

export interface OcurrenciaEvaluada {
  vencimientoId: string;
  /** Clave estable: la usan las decisiones y las alertas. */
  ocurrencia: string;
  /** Fecha que se muestra: la ocurrencia o su cita. */
  fecha: string;
  estado: EstadoOcurrencia;
  /** Ids de movimientos dudosos, por fecha. */
  candidatos: string[];
  cubiertoPor: string | null;
  hechoEl: string | null;
  /** Importe esperado (o el de referencia, si está cubierta). */
  importe: number | null;
  firme: boolean;
  importeCubierto: number | null;
  /** Decisión que la cerró; null = se cerró sola o sigue abierta. */
  decisionId: string | null;
}

export interface Evaluacion {
  ocurrencias: OcurrenciaEvaluada[];
  /** Movimientos que ya pertenecen a un vencimiento: no deben contar como anual o recurrente detectado. */
  reclamados: Set<string>;
}

export interface EntradaVencimientos {
  vencimientos: Vencimiento[];
  decisiones: Decision[];
  lecturas: LecturaKm[];
  transacciones: Transaction[];
  hasta: Date;
  now: Date;
}

/** Minúsculas, sin acentos (la ñ se conserva) y con los signos como espacios. Contrato con Swift. */
export const normalizarTexto = (s: string): string =>
  s.normalize('NFC').toLowerCase().replace(/ñ/g, '\uE000').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\uE000/g, 'ñ')
    .replace(/[^a-z0-9ñ]+/g, ' ').trim();

interface Mov { id: string; fecha: string; categoria: string; divisa: string; gasto: number; ingreso: number; palabras: Set<string> }

/** Vencimiento con su criterio ya normalizado. `suma`: alternativas de palabras de los cargos que se suman. */
interface Criterio { v: Vencimiento; palabras: string[]; grupo: string; suma: string[][] }

const porFechaId = (a: { fecha: string; id: string }, b: { fecha: string; id: string }) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id);
const importeDe = (v: Vencimiento, m: Mov) => (v.clase === 'cobro' ? m.ingreso : m.gasto);

const criterio = (v: Vencimiento): Criterio => {
  const texto = normalizarTexto(v.texto ?? '');
  const suma = v.clase === 'pago' && v.ancla === 'fija'
    ? (v.sumar_texto ?? '').split(',').map(normalizarTexto).filter(Boolean).map(x => x.split(' '))
    : [];
  return { v, palabras: texto ? texto.split(' ') : [], grupo: JSON.stringify([v.clase, v.divisa, texto, [...v.categoria_ids].sort()]), suma };
};

/** Cargo que se suma: mismas subcategorías y divisa, y todas las palabras de alguna alternativa. */
const coincideSuma = ({ v, suma }: Criterio, m: Mov): boolean =>
  importeDe(v, m) > 0 && m.divisa === v.divisa && v.categoria_ids.includes(m.categoria) && suma.some(ps => ps.every(p => m.palabras.has(p)));

const coincide = ({ v, palabras }: Criterio, m: Mov): boolean =>
  v.clase !== 'documento' && importeDe(v, m) > 0 && m.divisa === v.divisa && v.categoria_ids.includes(m.categoria) && palabras.every(p => m.palabras.has(p));

/** Sin texto solo se cierra solo si nadie de otro grupo vigila las mismas subcategorías y divisa. */
const puedeCerrar = (c: Criterio, todos: Criterio[]): boolean =>
  c.palabras.length > 0 || !todos.some(o =>
    o.grupo !== c.grupo && o.v.clase !== 'documento' && (o.v.clase === 'cobro') === (c.v.clase === 'cobro') &&
    o.v.divisa === c.v.divisa && o.v.categoria_ids.some(id => c.v.categoria_ids.includes(id)));

const enMargen = (v: Vencimiento, importe: number, referencia: number | null): boolean => {
  if (!referencia) return false;
  const r = importe / referencia, e = 1e-9;
  return v.clase === 'mantenimiento'
    ? r >= REGLAS.mantenimientoMin - e && r <= REGLAS.mantenimientoMax + e
    : Math.abs(r - 1) <= REGLAS.margenPago + e;
};

/** Ocurrencia de ancla fija en proceso. */
interface Fija {
  c: Criterio; ocurrencia: string; fecha: string; historica: boolean; candidatos: Mov[];
  dudosa: boolean; cubiertoPor: Mov | null; hechoEl: string | null; referencia: number | null; firme: boolean; decisionId: string | null;
  /** Importe esperado que se muestra: la referencia, o el total de la anterior si el pago suma cargos. */
  esperado: number | null;
  /** Suma de los cargos añadidos al que la cubre (0 si no suma). */
  extra: number;
  /** Ya hecha o en pausa: no se cierra, pero el movimiento que le toca no debe cerrar otra. */
  muda: boolean;
  absorbido: Mov | null;
}

const permutaciones = (n: number): number[][] =>
  n === 0 ? [[]] : permutaciones(n - 1).flatMap(p => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));

/** Decisiones de cierre por ocurrencia. Si cambió la fecha del vencimiento, valen para la más cercana; las demás quedan sueltas. */
const repartirDecisiones = (v: Vencimiento, fechas: string[], cierres: Decision[]): { porOcurrencia: Map<string, Decision>; sueltas: Decision[] } => {
  const porOcurrencia = new Map<string, Decision>();
  const sueltas: Decision[] = [];
  const resto = cierres.filter(d => {
    if (!fechas.includes(d.ocurrencia) || porOcurrencia.has(d.ocurrencia)) return true;
    porOcurrencia.set(d.ocurrencia, d);
    return false;
  });
  for (const d of resto.sort((a, b) => a.ocurrencia.localeCompare(b.ocurrencia) || a.id.localeCompare(b.id))) {
    const cerca = fechas.reduce((m, f) => (Math.abs(diasEntre(f, d.ocurrencia)) < Math.abs(diasEntre(m, d.ocurrencia)) ? f : m));
    const limite = v.cada_meses ? Math.floor((v.cada_meses * 30) / 2) : REGLAS.diasDespues;
    if (porOcurrencia.has(cerca) || Math.abs(diasEntre(cerca, d.ocurrencia)) > limite) sueltas.push(d);
    else porOcurrencia.set(cerca, d);
  }
  return { porOcurrencia, sueltas };
};

/** Único reparto óptimo entre ocurrencias y movimientos; null si no lo hay o hay empate. */
const repartir = (ocs: Fija[], movs: Mov[]): Mov[] | null => {
  if (ocs.length !== movs.length || ocs.length > REGLAS.gemelosMax) return null;
  let mejor: { movs: Mov[]; importe: number; dias: number } | null = null;
  let empate = false;
  for (const p of permutaciones(ocs.length)) {
    const orden = p.map(i => movs[i]);
    if (!ocs.every((o, i) => o.candidatos.includes(orden[i]) && enMargen(o.c.v, importeDe(o.c.v, orden[i]), o.referencia))) continue;
    const importe = ocs.reduce((s, o, i) => s + Math.abs(importeDe(o.c.v, orden[i]) / o.referencia! - 1), 0);
    const dias = ocs.reduce((s, o, i) => s + Math.abs(diasEntre(o.ocurrencia, orden[i].fecha)), 0);
    const dif = mejor ? (Math.abs(importe - mejor.importe) > 1e-9 ? importe - mejor.importe : dias - mejor.dias) : -1;
    if (dif < 0) { mejor = { movs: orden, importe, dias }; empate = false; }
    else if (dif === 0) empate = true;
  }
  return mejor && !empate ? mejor.movs : null;
};

/**
 * Estado de cada vencimiento, deducido de los movimientos y de las decisiones del usuario. No escribe nada:
 * si un movimiento cambia o se borra, el siguiente cálculo lo refleja.
 */
export const evaluarVencimientos = ({ vencimientos, decisiones, lecturas, transacciones, hasta, now }: EntradaVencimientos): Evaluacion => {
  const hoy = toFechaISO(now);
  const corte = toFechaISO(finMesAnterior(now));
  const criterios = [...vencimientos].sort((a, b) => a.id.localeCompare(b.id)).map(criterio);
  const noArchivados = criterios.filter(c => !c.v.archivado);
  const vigiladas = new Set(vencimientos.flatMap(v => v.categoria_ids));
  const vinculadosPorUsuario = new Set(decisiones.filter(d => d.tipo === 'vinculado').map(d => d.transaccion_id));

  const movs: Mov[] = transacciones
    .filter(t => vigiladas.has(t.subcategoriaId) || vinculadosPorUsuario.has(t.id))
    .map(t => ({ id: t.id, fecha: toFechaISO(t.fecha), categoria: t.subcategoriaId, divisa: t.divisa, gasto: t.gasto, ingreso: t.ingreso, palabras: new Set(normalizarTexto(t.comentario).split(' ')) }))
    .sort(porFechaId);
  const movPorId = new Map(movs.map(m => [m.id, m]));
  const vinculados = new Set([...vinculadosPorUsuario].filter(id => id !== null && movPorId.has(id)));
  const decDe = (id: string) => decisiones.filter(d => d.vencimiento_id === id);
  const rechazos = new Map<string, Set<string>>();
  for (const d of decisiones) if (d.tipo === 'rechazado' && d.transaccion_id) rechazos.set(d.vencimiento_id, (rechazos.get(d.vencimiento_id) ?? new Set()).add(d.transaccion_id));
  const rechazado = (c: Criterio, m: Mov) => rechazos.get(c.v.id)?.has(m.id) ?? false;

  const reclamados = new Set<string>();
  for (const id of vinculados) reclamados.add(id as string);
  // Los que solo coinciden también: una serie a medias dejaría un recurrente fantasma.
  for (const c of criterios) {
    if (c.palabras.length === 0 || (c.v.clase !== 'pago' && c.v.clase !== 'mantenimiento')) continue;
    for (const m of movs) if (coincide(c, m) && !rechazado(c, m)) reclamados.add(m.id);
  }

  const estado = (v: Vencimiento, fecha: string): EstadoOcurrencia => {
    if (fecha >= hoy) return 'proximo';
    if (v.clase === 'documento' || (v.clase === 'mantenimiento' && v.categoria_ids.length === 0)) return 'vencido';
    if (fecha > corte) return 'pendiente_importar';
    return v.clase === 'mantenimiento' || fecha >= sumarDias(corte, -REGLAS.diasVencido) ? 'vencido' : 'sin_confirmar';
  };

  // --- Ancla fija -------------------------------------------------------------------------------
  const flotantes = noArchivados.filter(c => c.v.ancla === 'ultima_vez');
  const fijas: Fija[] = [];
  const salida: OcurrenciaEvaluada[] = [];
  for (const c of noArchivados.filter(x => x.v.ancla === 'fija')) {
    const { v } = c;
    const fechas = ocurrenciasFijas(v, hasta);
    const citada = v.cita === null ? null : fechas.filter(f => f >= v.fecha)
      .reduce<string | null>((m, f) => (m === null || Math.abs(diasEntre(f, v.cita!)) < Math.abs(diasEntre(m, v.cita!)) ? f : m), null);
    const { porOcurrencia, sueltas } = repartirDecisiones(v, fechas, decDe(v.id).filter(d => d.tipo === 'hecho' || (d.tipo === 'vinculado' && movPorId.has(d.transaccion_id ?? ''))));
    const usados = new Set<string>();
    for (const ocurrencia of fechas) {
      const conCita = ocurrencia === citada;
      const cierre = porOcurrencia.get(ocurrencia);
      const w = ventana(v, ocurrencia);
      const desde = conCita && sumarDias(v.cita!, -30) < w.desde ? sumarDias(v.cita!, -30) : w.desde;
      const fin = conCita && sumarDias(v.cita!, 30) > w.hasta! ? sumarDias(v.cita!, 30) : w.hasta!;
      const candidatos = cierre?.tipo === 'vinculado' ? [] : movs.filter(m => m.fecha >= desde && m.fecha <= fin && !usados.has(m.id) && !vinculados.has(m.id) && coincide(c, m) && !rechazado(c, m));
      candidatos.forEach(m => usados.add(m.id));
      fijas.push({
        c, ocurrencia, fecha: conCita ? v.cita! : ocurrencia, historica: ocurrencia < v.fecha, candidatos, dudosa: false,
        cubiertoPor: cierre?.tipo === 'vinculado' ? movPorId.get(cierre.transaccion_id!)! : null,
        hechoEl: cierre?.tipo === 'hecho' ? cierre.fecha_real ?? ocurrencia : null, referencia: null, esperado: null, extra: 0, firme: false, decisionId: cierre?.id ?? null,
        muda: cierre?.tipo === 'hecho' || !v.activa, absorbido: null,
      });
    }
    if (v.activa) for (const d of sueltas) {
      const m = d.tipo === 'vinculado' ? movPorId.get(d.transaccion_id!)! : null;
      salida.push({
        vencimientoId: v.id, ocurrencia: d.ocurrencia, fecha: d.ocurrencia, estado: 'cubierto', candidatos: [], cubiertoPor: m?.id ?? null,
        hechoEl: m ? null : d.fecha_real ?? d.ocurrencia, importe: null, firme: false, importeCubierto: m ? importeDe(v, m) : null, decisionId: d.id,
      });
    }
  }

  // Un movimiento que sirve a dos grupos (o a un mantenimiento) no se cierra solo.
  const gruposDe = new Map<string, Set<string>>();
  for (const o of fijas) for (const m of o.candidatos) gruposDe.set(m.id, (gruposDe.get(m.id) ?? new Set()).add(o.c.grupo));
  for (const c of flotantes) for (const m of movs) {
    if (gruposDe.has(m.id) && coincide(c, m) && !rechazado(c, m) && m.fecha >= c.v.created_at.slice(0, 10)) gruposDe.get(m.id)!.add(c.grupo);
  }
  const compartido = (m: Mov) => (gruposDe.get(m.id)?.size ?? 0) > 1;

  // Ocurrencias enlazadas por un movimiento: se resuelven juntas.
  const padre = new Map<Fija, Fija>(fijas.map(o => [o, o]));
  const raiz = (o: Fija): Fija => { let r = o; while (padre.get(r) !== r) r = padre.get(r)!; return r; };
  const primera = new Map<string, Fija>();
  for (const o of fijas) for (const m of o.candidatos) {
    const p = primera.get(m.id);
    if (p) padre.set(raiz(o), raiz(p)); else primera.set(m.id, o);
  }
  const componentes = new Map<Fija, Fija[]>();
  for (const o of fijas) componentes.set(raiz(o), [...(componentes.get(raiz(o)) ?? []), o]);
  const orden = [...componentes.values()]
    .map(ocs => ocs.sort((a, b) => a.ocurrencia.localeCompare(b.ocurrencia) || a.c.v.id.localeCompare(b.c.v.id)))
    .sort((a, b) => a[0].ocurrencia.localeCompare(b[0].ocurrencia) || a[0].c.v.id.localeCompare(b[0].c.v.id));

  const cubiertas = new Map<string, { ocurrencia: string; importe: number }[]>();
  const anotar = (o: Fija, m: Mov) => cubiertas.set(o.c.v.id, [...(cubiertas.get(o.c.v.id) ?? []), { ocurrencia: o.ocurrencia, importe: importeDe(o.c.v, m) }]);
  for (const o of fijas) if (o.cubiertoPor) anotar(o, o.cubiertoPor);
  /** Totales (cargo que cubre + sumados) de los pagos que suman; se llenan tras el reparto. */
  const totales = new Map<string, { ocurrencia: string; importe: number; completo: boolean }[]>();
  const anterior = (lista: { ocurrencia: string; importe: number }[] | undefined, o: Fija) =>
    (lista ?? []).filter(x => x.ocurrencia < o.ocurrencia).sort((a, b) => a.ocurrencia.localeCompare(b.ocurrencia)).at(-1);
  const ponerReferencia = (o: Fija) => {
    const { v } = o.c;
    o.firme = v.importe !== null && v.importe_de === o.ocurrencia;
    o.referencia = o.firme ? v.importe : anterior(cubiertas.get(v.id), o)?.importe ?? v.importe;
    // El margen se mide con el cargo que cubre; lo que se espera pagar es el último total completo
    // (cuya ventana ya terminó: los plazos de uno en curso aún no han llegado todos).
    o.esperado = o.c.suma.length > 0 && !o.firme ? anterior(totales.get(v.id)?.filter(x => x.completo), o)?.importe ?? o.referencia : o.referencia;
  };
  for (const ocs of orden) {
    ocs.forEach(ponerReferencia);
    const pendientes = ocs.filter(o => o.candidatos.length > 0);
    if (pendientes.length === 0) continue;
    const suyos = [...new Set(pendientes.flatMap(o => o.candidatos))].sort(porFechaId);
    const reparto = suyos.some(compartido) || !pendientes.every(o => puedeCerrar(o.c, noArchivados)) ? null : repartir(pendientes, suyos);
    pendientes.forEach((o, i) => {
      if (reparto) {
        if (o.muda) o.absorbido = reparto[i]; else o.cubiertoPor = reparto[i];
        anotar(o, reparto[i]);
      } else o.dudosa = !o.muda;
    });
    suyos.forEach(m => reclamados.add(m.id));
  }

  // Cargos que se suman (plazos, IVA aparte): desde el cargo que cubre hasta el fin de la ventana de la ocurrencia.
  // No se toma un cargo que ya cubre, vincula o es candidato de algo, ni dos veces.
  const ocupados = new Set<string>([...vinculados].filter((id): id is string => id !== null));
  for (const o of fijas) {
    o.candidatos.forEach(m => ocupados.add(m.id));
    if (o.cubiertoPor) ocupados.add(o.cubiertoPor.id);
    if (o.absorbido) ocupados.add(o.absorbido.id);
  }
  const sumados = new Set<string>();
  for (const o of fijas) {
    const base = o.cubiertoPor ?? o.absorbido;
    if (!base) continue;
    const fin = ventana(o.c.v, o.ocurrencia).hasta!;
    if (o.c.suma.length > 0) {
      const hastaSuma = fin > base.fecha ? fin : base.fecha;
      for (const m of movs) {
        if (m.fecha < base.fecha || m.fecha > hastaSuma || ocupados.has(m.id) || sumados.has(m.id) || !coincideSuma(o.c, m) || rechazado(o.c, m)) continue;
        sumados.add(m.id);
        reclamados.add(m.id);
        o.extra += importeDe(o.c.v, m);
      }
    }
    totales.set(o.c.v.id, [...(totales.get(o.c.v.id) ?? []), { ocurrencia: o.ocurrencia, importe: importeDe(o.c.v, base) + o.extra, completo: fin < hoy }]);
  }
  fijas.forEach(ponerReferencia);

  // Un activo archivado no compite, pero los pagos que le tocarían tampoco son anuales detectados.
  for (const c of criterios) {
    if (!c.v.archivado || c.v.ancla !== 'fija') continue;
    for (const o of ocurrenciasFijas(c.v, hasta)) {
      const w = ventana(c.v, o);
      for (const m of movs) if (m.fecha >= w.desde && m.fecha <= w.hasta! && !gruposDe.has(m.id) && coincide(c, m) && !rechazado(c, m)) reclamados.add(m.id);
    }
  }

  salida.push(...fijas
    .filter(o => o.c.v.activa && (!o.historica || o.cubiertoPor || o.hechoEl))
    .map((o): OcurrenciaEvaluada => ({
      vencimientoId: o.c.v.id, ocurrencia: o.ocurrencia, fecha: o.fecha,
      estado: o.cubiertoPor || o.hechoEl ? 'cubierto' : o.dudosa ? 'por_confirmar' : estado(o.c.v, o.fecha),
      candidatos: o.dudosa ? o.candidatos.map(m => m.id) : [],
      cubiertoPor: o.cubiertoPor?.id ?? null, hechoEl: o.hechoEl, importe: o.esperado, firme: o.firme,
      importeCubierto: o.cubiertoPor ?? o.absorbido ? importeDe(o.c.v, (o.cubiertoPor ?? o.absorbido)!) + o.extra : null, decisionId: o.decisionId,
    })));

  // --- Última vez (mantenimiento): se recorre la historia en orden ------------------------------
  interface Viva { c: Criterio; ultima: { fecha: string; km: number | null }; dudosos: Mov[]; ultimoImporte: number | null; hechos: string[] }
  const vivas: Viva[] = flotantes.map(c => ({ c, ultima: { fecha: c.v.fecha, km: c.v.ultimo_km }, dudosos: [], ultimoImporte: null, hechos: [] }));
  const abierta = (x: Viva): { ocurrencia: string; fecha: string } | null => {
    const ocurrencia = proximaPorUltimaVez(x.c.v, x.ultima, lecturas);
    const cita = x.c.v.cita !== null && x.c.v.cita > x.ultima.fecha ? x.c.v.cita : null;
    if (!ocurrencia) return cita ? { ocurrencia: cita, fecha: cita } : null;
    return { ocurrencia, fecha: cita ?? ocurrencia };
  };
  const cubrir = (x: Viva, clave: string, fecha: string, m: Mov | null, decisionId: string | null) => {
    const referencia = x.ultimoImporte ?? x.c.v.importe;
    if (x.c.v.activa) salida.push({
      vencimientoId: x.c.v.id, ocurrencia: clave, fecha, estado: 'cubierto', candidatos: [], cubiertoPor: m?.id ?? null, hechoEl: m ? null : fecha,
      importe: referencia, firme: false, importeCubierto: m ? importeDe(x.c.v, m) : null, decisionId,
    });
    if (!m) x.hechos.push(fecha);
    if (m) { x.ultimoImporte = importeDe(x.c.v, m); reclamados.add(m.id); }
    if (fecha >= x.ultima.fecha) x.ultima = { fecha, km: null };
    x.dudosos = [];
  };
  type Evento = { fecha: string; orden: number; id: string; hacer: () => void };
  const eventos: Evento[] = [];
  for (const x of vivas) for (const d of decDe(x.c.v.id)) {
    const m = d.tipo === 'vinculado' ? movPorId.get(d.transaccion_id ?? '') : undefined;
    if (d.tipo === 'rechazado' || (d.tipo === 'vinculado' && !m)) continue;
    const fecha = m?.fecha ?? d.fecha_real ?? d.ocurrencia;
    eventos.push({ fecha, orden: 0, id: d.id, hacer: () => cubrir(x, d.ocurrencia, fecha, m ?? null, d.id) });
  }
  for (const m of movs) {
    if (vinculados.has(m.id)) continue;
    eventos.push({
      fecha: m.fecha, orden: 1, id: m.id, hacer: () => {
        const encajan = vivas.filter(x => {
          if (m.fecha < x.c.v.created_at.slice(0, 10) || !coincide(x.c, m) || rechazado(x.c, m)) return false;
          const a = abierta(x);
          return a !== null && m.fecha >= ventana(x.c.v, a.fecha, x.ultima.fecha).desde;
        });
        // El cargo de algo ya marcado como hecho llega días después: no debe cerrar otra tarea.
        const deHechos = vivas.filter(x => !encajan.includes(x) && m.fecha >= x.c.v.created_at.slice(0, 10) && coincide(x.c, m) && !rechazado(x.c, m) &&
          x.hechos.some(h => m.fecha >= sumarDias(h, -REGLAS.diasHechoAntes) && m.fecha <= sumarDias(h, REGLAS.diasHechoDespues)));
        if (encajan.length + deHechos.length === 0) return;
        if (encajan.length === 0) {
          reclamados.add(m.id);
          if (deHechos.length === 1) deHechos[0].hechos = [];
          return;
        }
        const x = encajan[0];
        if (encajan.length === 1 && deHechos.length === 0 && !x.c.v.activa) {
          reclamados.add(m.id);
          x.ultima = { fecha: m.fecha, km: null };
          return;
        }
        const deOtroActivo = noArchivados.some(o => o.v.ancla === 'ultima_vez' && o.v.activo_id !== x.c.v.activo_id && coincide(o, m) && !rechazado(o, m));
        const solo = encajan.length === 1 && deHechos.length === 0 && x.dudosos.length === 0 && !gruposDe.has(m.id) && !deOtroActivo && puedeCerrar(x.c, noArchivados);
        if (solo && enMargen(x.c.v, importeDe(x.c.v, m), x.ultimoImporte ?? x.c.v.importe)) cubrir(x, abierta(x)!.ocurrencia, m.fecha, m, null);
        else { encajan.forEach(y => y.dudosos.push(m)); reclamados.add(m.id); }
      },
    });
  }
  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden || a.id.localeCompare(b.id)).forEach(e => e.hacer());
  for (const x of vivas) {
    const a = abierta(x);
    if (!a || !x.c.v.activa) continue;
    salida.push({
      vencimientoId: x.c.v.id, ...a, estado: x.dudosos.length > 0 ? 'por_confirmar' : estado(x.c.v, a.fecha), candidatos: x.dudosos.map(m => m.id),
      cubiertoPor: null, hechoEl: null, importe: x.ultimoImporte ?? x.c.v.importe, firme: false, importeCubierto: null, decisionId: null,
    });
  }

  salida.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.vencimientoId.localeCompare(b.vencimientoId) || a.ocurrencia.localeCompare(b.ocurrencia));
  return { ocurrencias: salida, reclamados };
};
