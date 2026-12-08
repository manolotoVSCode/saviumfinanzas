import Foundation

/// Fila de vencimientos (src/lib/finance/vencimientos/tipos.ts). Fechas 'YYYY-MM-DD' locales.
public struct Vencimiento: Codable, Sendable, Identifiable, Hashable {
    public let id: String
    public let activoId: String?
    /// pago, documento, mantenimiento o cobro.
    public let clase: String
    public let concepto: String
    /// fija o ultima_vez.
    public let ancla: String
    public let fecha: String
    public let cadaMeses: Int?
    public let cadaKm: Int?
    public let ultimoKm: Int?
    public let cita: String?
    public let importe: Double?
    public let importeDe: String?
    public let divisa: String
    public let categoriaIds: [String]
    public let texto: String?
    /// Solo pagos de ancla fija: palabras de los cargos que se suman al que cubre (plazos, IVA aparte), separadas por comas.
    public let sumarTexto: String?
    public let prontoPago: String?
    public let prontoPagoDe: String?
    public let activa: Bool
    public let archivado: Bool
    public let createdAt: String
    /// Solo para mostrar (no intervienen en el cálculo).
    public let tipo: String?
    public let proveedor: String?
    public let enlace: String?
    public let avisos: [Int]?
    enum CodingKeys: String, CodingKey {
        case id, clase, concepto, ancla, fecha, cita, importe, divisa, texto, activa, archivado, tipo, proveedor, enlace, avisos
        case activoId = "activo_id", cadaMeses = "cada_meses", cadaKm = "cada_km", ultimoKm = "ultimo_km"
        case importeDe = "importe_de", categoriaIds = "categoria_ids", createdAt = "created_at"
        case prontoPago = "pronto_pago", prontoPagoDe = "pronto_pago_de", sumarTexto = "sumar_texto"
    }
}

/// Fila de vencimiento_decisiones.
public struct DecisionVencimiento: Codable, Sendable, Identifiable, Hashable {
    public let id: String
    public let vencimientoId: String
    public let ocurrencia: String
    /// vinculado, rechazado o hecho.
    public let tipo: String
    public let fechaReal: String?
    public let transaccionId: String?
    enum CodingKeys: String, CodingKey {
        case id, ocurrencia, tipo
        case vencimientoId = "vencimiento_id", fechaReal = "fecha_real", transaccionId = "transaccion_id"
    }
}

/// Fila de activo_kilometrajes.
public struct LecturaKm: Codable, Sendable, Hashable {
    public let activoId: String
    public let fecha: String
    public let km: Int
    public let kmAnual: Int?
    enum CodingKeys: String, CodingKey { case fecha, km, activoId = "activo_id", kmAnual = "km_anual" }
}

/// Port fiel de src/lib/finance/vencimientos (fixture shared/fixtures/vencimientos.json).
public enum Vencimientos {
    public enum Estado: String, Codable, Sendable {
        case cubierto, proximo, pendienteImportar = "pendiente_importar", vencido, sinConfirmar = "sin_confirmar", porConfirmar = "por_confirmar"
    }

    public struct Ocurrencia: Codable, Sendable, Equatable {
        public let vencimientoId: String
        /// Clave estable.
        public let ocurrencia: String
        /// Fecha que se muestra: la ocurrencia o su cita.
        public let fecha: String
        public let estado: Estado
        public let candidatos: [String]
        public let cubiertoPor: String?
        public let hechoEl: String?
        public let importe: Double?
        public let firme: Bool
        public let importeCubierto: Double?
        /// Decisión que la cerró; nil = se cerró sola o sigue abierta.
        public let decisionId: String?
    }

    public struct Evaluacion: Sendable {
        public let ocurrencias: [Ocurrencia]
        public let reclamados: Set<String>
    }

    // Reglas de la spec (REGLAS en tipos.ts).
    static let diasAntes = 60, diasDespues = 120, diasAntesMantenimiento = 90, diasTrasUltimaVez = 30
    static let mesesHistorico = 24, diasVencido = 90, gemelosMax = 6, diasRitmo = 90, diasHechoAntes = 15, diasHechoDespues = 30

    // MARK: Texto

    /// Minúsculas, sin acentos (la ñ se conserva) y con los signos como espacios.
    public static func normalizarTexto(_ s: String) -> String {
        let marca: Unicode.Scalar = "\u{E000}", enie: Unicode.Scalar = "ñ"
        var intermedio = String.UnicodeScalarView()
        for u in s.precomposedStringWithCanonicalMapping.lowercased().unicodeScalars { intermedio.append(u == enie ? marca : u) }
        var salida = String.UnicodeScalarView()
        var hueco = false
        for u in String(intermedio).decomposedStringWithCanonicalMapping.unicodeScalars where !(0x300...0x36F).contains(u.value) {
            let letra = u == marca ? enie : u
            if letra == enie || ("a"..."z").contains(letra) || ("0"..."9").contains(letra) {
                if hueco && !salida.isEmpty { salida.append(" ") }
                salida.append(letra)
                hueco = false
            } else { hueco = true }
        }
        return String(salida)
    }

    // MARK: Fechas

    static func ocurrenciasFijas(_ v: Vencimiento, hasta: String) -> [String] {
        guard let n = v.cadaMeses else { return [v.fecha] }
        var salida: [String] = []
        var i = -(mesesHistorico / n)
        while true {
            let f = DiasISO.sumarMeses(v.fecha, n * i)
            salida.append(f)
            if f > hasta && i >= 0 { return salida }
            i += 1
        }
    }

    private static func semi(_ a: String, _ b: String) -> Int { DiasISO.entre(a, b) / 2 }

    private static func finVentana(_ v: Vencimiento, _ n: Int, _ i: Int) -> String {
        let o = DiasISO.sumarMeses(v.fecha, n * i)
        return DiasISO.sumar(o, min(diasDespues, semi(o, DiasISO.sumarMeses(v.fecha, n * (i + 1)))))
    }

    /// Fecha de pronto pago de una ocurrencia; la de periodos siguientes se traslada.
    static func prontoPago(_ v: Vencimiento, _ ocurrencia: String) -> String? {
        guard let pp = v.prontoPago, let de = v.prontoPagoDe else { return nil }
        if de == ocurrencia { return pp }
        guard v.cadaMeses != nil, ocurrencia >= de else { return nil }
        let (a, b) = (DiasISO.partes(de), DiasISO.partes(ocurrencia))
        return DiasISO.sumarMeses(pp, (b.y - a.y) * 12 + b.m - a.m)
    }

    static func ventana(_ v: Vencimiento, _ ocurrencia: String, ultima: String? = nil) -> (desde: String, hasta: String?) {
        if v.ancla == "ultima_vez" {
            let base = ultima ?? v.fecha
            let antes = v.cadaMeses.map { min(diasAntesMantenimiento, semi(base, DiasISO.sumarMeses(base, $0))) } ?? diasAntesMantenimiento
            return (max(DiasISO.sumar(ocurrencia, -antes), DiasISO.sumar(base, diasTrasUltimaVez)), nil)
        }
        let pronto = prontoPago(v, ocurrencia).map { DiasISO.sumar($0, -diasAntes) }
        func abrir(_ desde: String) -> String { pronto.map { min($0, desde) } ?? desde }
        guard let n = v.cadaMeses else { return (abrir(DiasISO.sumar(ocurrencia, -diasAntes)), DiasISO.sumar(ocurrencia, diasDespues)) }
        let (a, b) = (DiasISO.partes(v.fecha), DiasISO.partes(ocurrencia))
        let i = Int((Double((b.y - a.y) * 12 + b.m - a.m) / Double(n)).rounded())
        let s = semi(ocurrencia, DiasISO.sumarMeses(v.fecha, n * (i + 1)))
        return (max(abrir(DiasISO.sumar(ocurrencia, -min(diasAntes, s))), DiasISO.sumar(finVentana(v, n, i - 1), 1)), finVentana(v, n, i))
    }

    static func ritmo(_ o: [LecturaKm]) -> Double? {
        if let u = o.last, let p = o.dropLast().last {
            let dias = DiasISO.entre(p.fecha, u.fecha)
            if dias >= diasRitmo { return Double(u.km - p.km) / Double(dias) }
        }
        guard let anual = o.last(where: { $0.kmAnual != nil })?.kmAnual else { return nil }
        return Double(anual) / 365
    }

    public static func kmEstimado(_ lecturas: [LecturaKm], _ fecha: String) -> Double? {
        let o = lecturas.sorted { $0.fecha < $1.fecha }
        guard let u = o.last, let r = ritmo(o) else { return nil }
        // Math.round de JavaScript: el medio sube.
        return max(0, (Double(u.km) + r * Double(DiasISO.entre(u.fecha, fecha)) + 0.5).rounded(.down))
    }

    static func fechaParaKm(_ lecturas: [LecturaKm], _ km: Double) -> String? {
        let o = lecturas.sorted { $0.fecha < $1.fecha }
        guard let u = o.last, let r = ritmo(o), r > 0 else { return nil }
        return DiasISO.sumar(u.fecha, Int(((km - Double(u.km)) / r).rounded(.up)))
    }

    static func proximaPorUltimaVez(_ v: Vencimiento, fecha: String, km: Double?, lecturas: [LecturaKm]) -> String? {
        let porTiempo = v.cadaMeses.map { DiasISO.sumarMeses(fecha, $0) }
        var porKm: String?
        if let cada = v.cadaKm {
            let propias = lecturas.filter { $0.activoId == v.activoId }
            if let base = km ?? kmEstimado(propias, fecha) { porKm = fechaParaKm(propias, base + Double(cada)) }
        }
        if let t = porTiempo, let k = porKm { return min(t, k) }
        return porTiempo ?? porKm
    }

    // MARK: Cierre

    private final class Mov {
        let id: String, fecha: String, categoria: String, divisa: String, gasto: Double, ingreso: Double, palabras: Set<String>
        init(_ t: Transaccion) {
            id = t.id; fecha = String(t.fecha.prefix(10)); categoria = t.subcategoriaId; divisa = t.divisa; gasto = t.gasto; ingreso = t.ingreso
            palabras = Set(Vencimientos.normalizarTexto(t.comentario).split(separator: " ").map(String.init))
        }
    }

    private struct Criterio {
        let v: Vencimiento, palabras: [String], grupo: String
        /// Alternativas de palabras de los cargos que se suman.
        let suma: [[String]]
        init(_ v: Vencimiento) {
            let texto = Vencimientos.normalizarTexto(v.texto ?? "")
            self.v = v
            palabras = texto.split(separator: " ").map(String.init)
            grupo = [v.clase, v.divisa, texto, v.categoriaIds.sorted().joined(separator: ",")].joined(separator: "|")
            suma = v.clase == "pago" && v.ancla == "fija"
                ? (v.sumarTexto ?? "").split(separator: ",", omittingEmptySubsequences: false).map { Vencimientos.normalizarTexto(String($0)) }
                    .filter { !$0.isEmpty }.map { $0.split(separator: " ").map(String.init) }
                : []
        }
        /// Cargo que se suma: mismas subcategorías y divisa, y todas las palabras de alguna alternativa.
        func coincideSuma(_ m: Mov) -> Bool {
            importe(m) > 0 && m.divisa == v.divisa && v.categoriaIds.contains(m.categoria) && suma.contains { $0.allSatisfy(m.palabras.contains) }
        }
        func importe(_ m: Mov) -> Double { v.clase == "cobro" ? m.ingreso : m.gasto }
        func coincide(_ m: Mov) -> Bool {
            v.clase != "documento" && importe(m) > 0 && m.divisa == v.divisa && v.categoriaIds.contains(m.categoria) && palabras.allSatisfy(m.palabras.contains)
        }
        /// Sin texto solo se cierra solo si nadie de otro grupo vigila las mismas subcategorías y divisa.
        func puedeCerrar(_ todos: [Criterio]) -> Bool {
            !palabras.isEmpty || !todos.contains { o in
                o.grupo != grupo && o.v.clase != "documento" && (o.v.clase == "cobro") == (v.clase == "cobro")
                    && o.v.divisa == v.divisa && o.v.categoriaIds.contains { v.categoriaIds.contains($0) }
            }
        }
        func enMargen(_ importe: Double, _ referencia: Double?) -> Bool {
            guard let ref = referencia, ref != 0 else { return false }
            let r = importe / ref, e = 1e-9
            return v.clase == "mantenimiento" ? r >= 0.5 - e && r <= 2 + e : abs(r - 1) <= 0.35 + e
        }
    }

    private final class Fija {
        let c: Criterio, ocurrencia: String, fecha: String, historica: Bool, candidatos: [Mov], hechoEl: String?, decisionId: String?
        /// Ya hecha o en pausa: no se cierra, pero el movimiento que le toca no debe cerrar otra.
        let muda: Bool
        var absorbido: Mov?
        var dudosa = false, cubiertoPor: Mov?, referencia: Double?, firme = false
        /// Importe esperado que se muestra; suma de los cargos añadidos al que la cubre.
        var esperado: Double?, extra = 0.0
        var padre: Fija?
        init(c: Criterio, ocurrencia: String, fecha: String, historica: Bool, candidatos: [Mov], cubiertoPor: Mov?, hechoEl: String?, decisionId: String?, muda: Bool) {
            self.c = c; self.ocurrencia = ocurrencia; self.fecha = fecha; self.historica = historica
            self.candidatos = candidatos; self.cubiertoPor = cubiertoPor; self.hechoEl = hechoEl
            self.decisionId = decisionId; self.muda = muda
        }
        var raiz: Fija { var r = self; while let p = r.padre { r = p }; return r }
    }

    private final class Viva {
        let c: Criterio
        var fecha: String, km: Double?, dudosos: [Mov] = [], ultimoImporte: Double?, hechos: [String] = []
        init(_ c: Criterio) { self.c = c; fecha = c.v.fecha; km = c.v.ultimoKm.map(Double.init) }
        var referencia: Double? { ultimoImporte ?? c.v.importe }
    }

    private static func permutaciones(_ n: Int) -> [[Int]] {
        n == 0 ? [[]] : permutaciones(n - 1).flatMap { p in (0..<n).map { i in Array(p[..<i]) + [n - 1] + Array(p[i...]) } }
    }

    /// Decisiones de cierre por ocurrencia; si cambió la fecha del vencimiento, valen para la más cercana.
    private static func repartirDecisiones(_ v: Vencimiento, _ fechas: [String], _ cierres: [DecisionVencimiento]) -> (porOcurrencia: [String: DecisionVencimiento], sueltas: [DecisionVencimiento]) {
        var por: [String: DecisionVencimiento] = [:]
        var sueltas: [DecisionVencimiento] = []
        let resto = cierres.filter { d in
            if !fechas.contains(d.ocurrencia) || por[d.ocurrencia] != nil { return true }
            por[d.ocurrencia] = d
            return false
        }
        for d in resto.sorted(by: { ($0.ocurrencia, $0.id) < ($1.ocurrencia, $1.id) }) {
            var cerca = fechas[0]
            for f in fechas where abs(DiasISO.entre(f, d.ocurrencia)) < abs(DiasISO.entre(cerca, d.ocurrencia)) { cerca = f }
            let limite = v.cadaMeses.map { $0 * 30 / 2 } ?? diasDespues
            if por[cerca] != nil || abs(DiasISO.entre(cerca, d.ocurrencia)) > limite { sueltas.append(d) } else { por[cerca] = d }
        }
        return (por, sueltas)
    }

    /// Único reparto óptimo entre ocurrencias y movimientos; nil si no lo hay o hay empate.
    private static func repartir(_ ocs: [Fija], _ movs: [Mov]) -> [Mov]? {
        guard ocs.count == movs.count, ocs.count <= gemelosMax else { return nil }
        var mejor: (movs: [Mov], importe: Double, dias: Int)?
        var empate = false
        for p in permutaciones(ocs.count) {
            let orden = p.map { movs[$0] }
            let pares = Array(zip(ocs, orden))
            guard pares.allSatisfy({ o, m in o.candidatos.contains { $0 === m } && o.c.enMargen(o.c.importe(m), o.referencia) }) else { continue }
            let importe = pares.reduce(0.0) { $0 + abs($1.0.c.importe($1.1) / $1.0.referencia! - 1) }
            let dias = pares.reduce(0) { $0 + abs(DiasISO.entre($1.0.ocurrencia, $1.1.fecha)) }
            if let m = mejor {
                let dif = abs(importe - m.importe) > 1e-9 ? importe - m.importe : Double(dias - m.dias)
                if dif < 0 { mejor = (orden, importe, dias); empate = false } else if dif == 0 { empate = true }
            } else { mejor = (orden, importe, dias) }
        }
        return empate ? nil : mejor?.movs
    }

    /// Estado de cada vencimiento, deducido de los movimientos y de las decisiones.
    public static func evaluar(vencimientos: [Vencimiento], decisiones: [DecisionVencimiento], lecturas: [LecturaKm], movimientos: [Transaccion],
                               hasta: String, now: Date, calendario: Calendar) -> Evaluacion {
        let hoy = Fechas.isoLocal(now, calendario: calendario)
        let corte = Fechas.isoLocal(Fechas.finMesAnterior(now, calendario: calendario), calendario: calendario)
        let criterios = vencimientos.sorted { $0.id < $1.id }.map(Criterio.init)
        let noArchivados = criterios.filter { !$0.v.archivado }
        let vigiladas = Set(vencimientos.flatMap(\.categoriaIds))
        let vinculadosPorUsuario = Set(decisiones.filter { $0.tipo == "vinculado" }.compactMap(\.transaccionId))
        let movs = movimientos.filter { vigiladas.contains($0.subcategoriaId) || vinculadosPorUsuario.contains($0.id) }.map(Mov.init)
            .sorted { ($0.fecha, $0.id) < ($1.fecha, $1.id) }
        let movPorId = Dictionary(movs.map { ($0.id, $0) }, uniquingKeysWith: { $1 })
        let vinculados = vinculadosPorUsuario.filter { movPorId[$0] != nil }
        var rechazos: [String: Set<String>] = [:]
        for d in decisiones where d.tipo == "rechazado" { if let t = d.transaccionId { rechazos[d.vencimientoId, default: []].insert(t) } }
        func rechazado(_ c: Criterio, _ m: Mov) -> Bool { rechazos[c.v.id]?.contains(m.id) ?? false }

        var reclamados = Set(vinculados)
        for c in criterios where !c.palabras.isEmpty && (c.v.clase == "pago" || c.v.clase == "mantenimiento") {
            for m in movs where c.coincide(m) && !rechazado(c, m) { reclamados.insert(m.id) }
        }

        func estado(_ v: Vencimiento, _ fecha: String) -> Estado {
            if fecha >= hoy { return .proximo }
            if v.clase == "documento" || (v.clase == "mantenimiento" && v.categoriaIds.isEmpty) { return .vencido }
            if fecha > corte { return .pendienteImportar }
            return v.clase == "mantenimiento" || fecha >= DiasISO.sumar(corte, -diasVencido) ? .vencido : .sinConfirmar
        }

        // Ancla fija
        let flotantes = noArchivados.filter { $0.v.ancla == "ultima_vez" }
        var fijas: [Fija] = []
        var salida: [Ocurrencia] = []
        for c in noArchivados where c.v.ancla == "fija" {
            let v = c.v
            let fechas = ocurrenciasFijas(v, hasta: hasta)
            var citada: String?
            if let cita = v.cita {
                for f in fechas where f >= v.fecha {
                    if let m = citada { if abs(DiasISO.entre(f, cita)) < abs(DiasISO.entre(m, cita)) { citada = f } } else { citada = f }
                }
            }
            let (porOcurrencia, sueltas) = repartirDecisiones(v, fechas, decisiones.filter { d in
                d.vencimientoId == v.id && (d.tipo == "hecho" || (d.tipo == "vinculado" && movPorId[d.transaccionId ?? ""] != nil))
            })
            var usados = Set<String>()
            for o in fechas {
                let conCita = o == citada
                let cierre = porOcurrencia[o]
                let w = ventana(v, o)
                let desde = conCita ? min(w.desde, DiasISO.sumar(v.cita!, -30)) : w.desde
                let fin = conCita ? max(w.hasta!, DiasISO.sumar(v.cita!, 30)) : w.hasta!
                let candidatos = cierre?.tipo == "vinculado" ? [] : movs.filter {
                    $0.fecha >= desde && $0.fecha <= fin && !usados.contains($0.id) && !vinculados.contains($0.id) && c.coincide($0) && !rechazado(c, $0)
                }
                candidatos.forEach { usados.insert($0.id) }
                fijas.append(Fija(c: c, ocurrencia: o, fecha: conCita ? v.cita! : o, historica: o < v.fecha, candidatos: candidatos,
                                  cubiertoPor: cierre?.tipo == "vinculado" ? movPorId[cierre!.transaccionId!] : nil,
                                  hechoEl: cierre?.tipo == "hecho" ? cierre!.fechaReal ?? o : nil, decisionId: cierre?.id,
                                  muda: cierre?.tipo == "hecho" || !v.activa))
            }
            if v.activa { for d in sueltas {
                let m = d.tipo == "vinculado" ? movPorId[d.transaccionId!] : nil
                salida.append(Ocurrencia(vencimientoId: v.id, ocurrencia: d.ocurrencia, fecha: d.ocurrencia, estado: .cubierto, candidatos: [], cubiertoPor: m?.id,
                                         hechoEl: m == nil ? d.fechaReal ?? d.ocurrencia : nil, importe: nil, firme: false,
                                         importeCubierto: m.map { c.importe($0) }, decisionId: d.id))
            } }
        }

        var gruposDe: [String: Set<String>] = [:]
        for o in fijas { for m in o.candidatos { gruposDe[m.id, default: []].insert(o.c.grupo) } }
        for c in flotantes { for m in movs where gruposDe[m.id] != nil && c.coincide(m) && !rechazado(c, m) && m.fecha >= c.v.createdAt.prefix(10) { gruposDe[m.id]!.insert(c.grupo) } }

        var primera: [String: Fija] = [:]
        for o in fijas { for m in o.candidatos {
            if let p = primera[m.id] { let (a, b) = (o.raiz, p.raiz); if a !== b { a.padre = b } } else { primera[m.id] = o }
        } }
        let componentes = Dictionary(grouping: fijas) { ObjectIdentifier($0.raiz) }.values
            .map { $0.sorted { ($0.ocurrencia, $0.c.v.id) < ($1.ocurrencia, $1.c.v.id) } }
            .sorted { ($0[0].ocurrencia, $0[0].c.v.id) < ($1[0].ocurrencia, $1[0].c.v.id) }

        var cubiertas: [String: [(ocurrencia: String, importe: Double)]] = [:]
        func anotar(_ o: Fija, _ m: Mov) { cubiertas[o.c.v.id, default: []].append((o.ocurrencia, o.c.importe(m))) }
        for o in fijas { if let m = o.cubiertoPor { anotar(o, m) } }
        /// Totales (cargo que cubre + sumados) de los pagos que suman; se llenan tras el reparto.
        var totales: [String: [(ocurrencia: String, importe: Double, completo: Bool)]] = [:]
        func ponerReferencia(_ o: Fija) {
            let v = o.c.v
            o.firme = v.importe != nil && v.importeDe == o.ocurrencia
            let previa = (cubiertas[v.id] ?? []).filter { $0.ocurrencia < o.ocurrencia }.max { $0.ocurrencia < $1.ocurrencia }
            o.referencia = o.firme ? v.importe : previa?.importe ?? v.importe
            // El margen se mide con el cargo que cubre; lo esperado es el último total completo.
            if !o.c.suma.isEmpty && !o.firme {
                let total = (totales[v.id] ?? []).filter { $0.completo && $0.ocurrencia < o.ocurrencia }.max { $0.ocurrencia < $1.ocurrencia }
                o.esperado = total?.importe ?? o.referencia
            } else { o.esperado = o.referencia }
        }
        for ocs in componentes {
            ocs.forEach(ponerReferencia)
            let pendientes = ocs.filter { !$0.candidatos.isEmpty }
            if pendientes.isEmpty { continue }
            var vistos = Set<String>()
            let suyos = pendientes.flatMap(\.candidatos).filter { vistos.insert($0.id).inserted }.sorted { ($0.fecha, $0.id) < ($1.fecha, $1.id) }
            let compartido = suyos.contains { (gruposDe[$0.id]?.count ?? 0) > 1 }
            let reparto = compartido || !pendientes.allSatisfy({ $0.c.puedeCerrar(noArchivados) }) ? nil : repartir(pendientes, suyos)
            for (i, o) in pendientes.enumerated() {
                if let r = reparto {
                    if o.muda { o.absorbido = r[i] } else { o.cubiertoPor = r[i] }
                    anotar(o, r[i])
                } else { o.dudosa = !o.muda }
            }
            suyos.forEach { reclamados.insert($0.id) }
        }

        // Cargos que se suman (plazos, IVA aparte): desde el cargo que cubre hasta el fin de la ventana de la ocurrencia.
        // No se toma un cargo que ya cubre, vincula o es candidato de algo, ni dos veces.
        var ocupados = Set(vinculados)
        for o in fijas {
            o.candidatos.forEach { ocupados.insert($0.id) }
            if let m = o.cubiertoPor { ocupados.insert(m.id) }
            if let m = o.absorbido { ocupados.insert(m.id) }
        }
        var sumados = Set<String>()
        for o in fijas {
            guard let base = o.cubiertoPor ?? o.absorbido else { continue }
            let fin = ventana(o.c.v, o.ocurrencia).hasta!
            if !o.c.suma.isEmpty {
                let hastaSuma = max(fin, base.fecha)
                for m in movs where m.fecha >= base.fecha && m.fecha <= hastaSuma && !ocupados.contains(m.id) && !sumados.contains(m.id)
                    && o.c.coincideSuma(m) && !rechazado(o.c, m) {
                    sumados.insert(m.id)
                    reclamados.insert(m.id)
                    o.extra += o.c.importe(m)
                }
            }
            totales[o.c.v.id, default: []].append((o.ocurrencia, o.c.importe(base) + o.extra, fin < hoy))
        }
        fijas.forEach(ponerReferencia)

        // Un activo archivado no compite, pero los pagos que le tocarían tampoco son anuales detectados.
        for c in criterios where c.v.archivado && c.v.ancla == "fija" {
            for o in ocurrenciasFijas(c.v, hasta: hasta) {
                let w = ventana(c.v, o)
                for m in movs where m.fecha >= w.desde && m.fecha <= w.hasta! && gruposDe[m.id] == nil && c.coincide(m) && !rechazado(c, m) { reclamados.insert(m.id) }
            }
        }

        salida += fijas.filter { $0.c.v.activa && (!$0.historica || $0.cubiertoPor != nil || $0.hechoEl != nil) }.map { o in
            Ocurrencia(vencimientoId: o.c.v.id, ocurrencia: o.ocurrencia, fecha: o.fecha,
                       estado: o.cubiertoPor != nil || o.hechoEl != nil ? .cubierto : o.dudosa ? .porConfirmar : estado(o.c.v, o.fecha),
                       candidatos: o.dudosa ? o.candidatos.map(\.id) : [], cubiertoPor: o.cubiertoPor?.id, hechoEl: o.hechoEl,
                       importe: o.esperado, firme: o.firme, importeCubierto: (o.cubiertoPor ?? o.absorbido).map { o.c.importe($0) + o.extra },
                       decisionId: o.decisionId)
        }

        // Última vez (mantenimiento)
        let vivas = flotantes.map(Viva.init)
        func abierta(_ x: Viva) -> (ocurrencia: String, fecha: String)? {
            let o = proximaPorUltimaVez(x.c.v, fecha: x.fecha, km: x.km, lecturas: lecturas)
            let cita = x.c.v.cita.flatMap { $0 > x.fecha ? $0 : nil }
            guard let o else { return cita.map { ($0, $0) } }
            return (o, cita ?? o)
        }
        func cubrir(_ x: Viva, _ clave: String, _ fecha: String, _ m: Mov?, _ decisionId: String?) {
            if x.c.v.activa { salida.append(Ocurrencia(vencimientoId: x.c.v.id, ocurrencia: clave, fecha: fecha, estado: .cubierto, candidatos: [], cubiertoPor: m?.id,
                                     hechoEl: m == nil ? fecha : nil, importe: x.referencia, firme: false, importeCubierto: m.map { x.c.importe($0) }, decisionId: decisionId)) }
            if m == nil { x.hechos.append(fecha) }
            if let m { x.ultimoImporte = x.c.importe(m); reclamados.insert(m.id) }
            if fecha >= x.fecha { x.fecha = fecha; x.km = nil }
            x.dudosos = []
        }
        func procesar(_ m: Mov) {
            let encajan = vivas.filter { x in
                guard m.fecha >= x.c.v.createdAt.prefix(10), x.c.coincide(m), !rechazado(x.c, m), let a = abierta(x) else { return false }
                return m.fecha >= ventana(x.c.v, a.fecha, ultima: x.fecha).desde
            }
            // El cargo de algo ya marcado como hecho llega días después: no debe cerrar otra tarea.
            let deHechos = vivas.filter { x in
                !encajan.contains { $0 === x } && m.fecha >= x.c.v.createdAt.prefix(10) && x.c.coincide(m) && !rechazado(x.c, m)
                    && x.hechos.contains { m.fecha >= DiasISO.sumar($0, -diasHechoAntes) && m.fecha <= DiasISO.sumar($0, diasHechoDespues) }
            }
            guard let x = encajan.first else {
                if !deHechos.isEmpty { reclamados.insert(m.id) }
                if deHechos.count == 1 { deHechos[0].hechos = [] }
                return
            }
            if encajan.count == 1 && deHechos.isEmpty && !x.c.v.activa {
                reclamados.insert(m.id)
                x.fecha = m.fecha; x.km = nil
                return
            }
            let deOtroActivo = noArchivados.contains { $0.v.ancla == "ultima_vez" && $0.v.activoId != x.c.v.activoId && $0.coincide(m) && !rechazado($0, m) }
            let solo = encajan.count == 1 && deHechos.isEmpty && x.dudosos.isEmpty && gruposDe[m.id] == nil && !deOtroActivo && x.c.puedeCerrar(noArchivados)
            if solo && x.c.enMargen(x.c.importe(m), x.referencia) { cubrir(x, abierta(x)!.ocurrencia, m.fecha, m, nil) }
            else { encajan.forEach { $0.dudosos.append(m) }; reclamados.insert(m.id) }
        }
        var eventos: [(fecha: String, orden: Int, id: String, hacer: () -> Void)] = []
        for x in vivas { for d in decisiones where d.vencimientoId == x.c.v.id && d.tipo != "rechazado" {
            let m = d.tipo == "vinculado" ? movPorId[d.transaccionId ?? ""] : nil
            if d.tipo == "vinculado" && m == nil { continue }
            let fecha = m?.fecha ?? d.fechaReal ?? d.ocurrencia
            eventos.append((fecha, 0, d.id, { cubrir(x, d.ocurrencia, fecha, m, d.id) }))
        } }
        for m in movs where !vinculados.contains(m.id) { eventos.append((m.fecha, 1, m.id, { procesar(m) })) }
        eventos.sorted { ($0.fecha, $0.orden, $0.id) < ($1.fecha, $1.orden, $1.id) }.forEach { $0.hacer() }
        for x in vivas {
            guard x.c.v.activa, let a = abierta(x) else { continue }
            salida.append(Ocurrencia(vencimientoId: x.c.v.id, ocurrencia: a.ocurrencia, fecha: a.fecha,
                                     estado: x.dudosos.isEmpty ? estado(x.c.v, a.fecha) : .porConfirmar, candidatos: x.dudosos.map(\.id),
                                     cubiertoPor: nil, hechoEl: nil, importe: x.referencia, firme: false, importeCubierto: nil, decisionId: nil))
        }
        salida.sort { ($0.fecha, $0.vencimientoId, $0.ocurrencia) < ($1.fecha, $1.vencimientoId, $1.ocurrencia) }
        return Evaluacion(ocurrencias: salida, reclamados: reclamados)
    }
}
