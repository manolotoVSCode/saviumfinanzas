import Foundation

/// Port de los informes de la web: MonthlyExpenseComparison, MonthlyIncomeComparison (src/components)
/// y computeNetWorthHistory (src/lib/finance/netWorthHistory.ts).
public enum Informes {
    static let mesesCortos = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
    static let mesesLargos = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
    /// Ni ingreso ni gasto del día a día (como en la web).
    static let categoriaExcluida = "Compra Venta Inmuebles"

    public enum Lado: Sendable { case ingresos, gastos }

    public struct Mes: Sendable, Identifiable, Hashable {
        public var id: String { String(format: "%04d-%02d", anio, mes) }
        public let anio: Int
        /// 1-12.
        public let mes: Int
        public let total: Double
        /// Gastos: por categoría; ingresos: por subcategoría (como la web). Mayor primero.
        public let desglose: [Parte]
        public let movimientos: Int
        public var etiqueta: String { "\(mesesLargos[mes - 1]) \(anio)" }
        public var corta: String { "\(mesesCortos[mes - 1]) \(String(anio).suffix(2))" }
    }

    public struct Parte: Sendable, Hashable, Identifiable {
        public var id: String { nombre }
        public let nombre: String
        public let total: Double
    }

    public struct Resumen: Sendable {
        public let promedio: Double
        public let maximo: Mes?
        public let minimo: Mes?
        /// Último mes contra el anterior, en %; nil si el anterior es 0.
        public let tendencia: Double?
    }

    /// Los `meses` cerrados anteriores al de `now`, solo en `divisa` y sin convertir (la web filtra por divisa).
    public static func mensual(_ lado: Lado, movimientos: [Transaccion], categorias: [Categoria], divisa: String, meses: Int,
                               now: Date, calendario: Calendar) -> [Mes] {
        let tipo = lado == .gastos ? "Gastos" : "Ingreso"
        let porId = Dictionary(categorias.map { ($0.id, $0) }, uniquingKeysWith: { _, b in b })
        let validas = Set(categorias.filter { $0.tipo == tipo && $0.categoria != categoriaExcluida }.map(\.id))
        let c = calendario.dateComponents([.year, .month], from: now)
        var salida: [Mes] = []
        for i in stride(from: meses, through: 1, by: -1) {
            var anio = c.year!, mes = c.month! - i
            while mes < 1 { mes += 12; anio -= 1 }
            var total = 0.0, n = 0
            var partes: [String: Double] = [:]
            for t in movimientos {
                let importe = lado == .gastos ? t.gasto : t.ingreso
                guard importe > 0, t.divisa == divisa, validas.contains(t.subcategoriaId) else { continue }
                let p = DiasISO.partes(String(t.fecha.prefix(10)))
                guard p.y == anio, p.m == mes else { continue }
                total += importe; n += 1
                let cat = porId[t.subcategoriaId]
                let nombre = (lado == .gastos ? cat?.categoria : cat?.subcategoria) ?? "Sin categoría"
                partes[nombre, default: 0] += importe
            }
            salida.append(Mes(anio: anio, mes: mes, total: total,
                              desglose: partes.map { Parte(nombre: $0.key, total: $0.value) }.sorted { ($0.total, $1.nombre) > ($1.total, $0.nombre) },
                              movimientos: n))
        }
        return salida
    }

    public static func resumen(_ meses: [Mes]) -> Resumen {
        guard !meses.isEmpty else { return Resumen(promedio: 0, maximo: nil, minimo: nil, tendencia: nil) }
        let totales = meses.map(\.total)
        let maximo = meses.first { $0.total == totales.max() }
        let minimo = meses.first { $0.total == totales.min() }
        var tendencia: Double?
        if meses.count >= 2, meses[meses.count - 2].total > 0 {
            let a = meses[meses.count - 2].total, b = meses[meses.count - 1].total
            tendencia = (b - a) / a * 100
        }
        return Resumen(promedio: totales.reduce(0, +) / Double(totales.count), maximo: maximo, minimo: minimo, tendencia: tendencia)
    }

    /// Divisas con algún importe del lado pedido (selector de la web).
    public static func divisas(_ lado: Lado, movimientos: [Transaccion]) -> [String] {
        Set(movimientos.filter { (lado == .gastos ? $0.gasto : $0.ingreso) > 0 && !$0.divisa.isEmpty }.map(\.divisa)).sorted()
    }

    // MARK: Historial de patrimonio

    public struct PuntoPatrimonio: Sendable, Identifiable, Hashable {
        public var id: String { String(format: "%04d-%02d", anio, mes) }
        public let anio: Int
        public let mes: Int
        public let activos: Double
        public let pasivos: Double
        public var patrimonio: Double { activos - pasivos }
        public var etiqueta: String { "\(mesesCortos[mes - 1]) \(anio)" }
        /// Día 1 del mes, para el eje de fechas de la gráfica.
        public func inicio(_ calendario: Calendar) -> Date { calendario.date(from: DateComponents(year: anio, month: mes, day: 1))! }
    }

    static let tiposActivo: Set<String> = ["Efectivo", "Banco", "Ahorros", "Inversiones", "Empresa Propia", "Bien Raíz"]
    static let tiposPasivo: Set<String> = ["Tarjeta de Crédito", "Hipoteca"]

    /// Patrimonio al cierre de cada mes reconstruido con los movimientos y las tasas actuales (no hay histórico de tasas).
    public static func historialPatrimonio(cuentas: [Cuenta], movimientos: [Transaccion], tasas: Tasas, moneda: Divisa,
                                           now: Date, calendario: Calendar, meses: Int? = nil) -> [PuntoPatrimonio] {
        let relevantes = cuentas.filter { (tiposActivo.contains($0.tipo) && !$0.vendida) || tiposPasivo.contains($0.tipo) }
        guard !relevantes.isEmpty else { return [] }
        let ids = Set(relevantes.map(\.id))
        let orden = movimientos.filter { ids.contains($0.cuentaId) }.sorted { $0.fecha.prefix(10) < $1.fecha.prefix(10) }
        let hoy = calendario.dateComponents([.year, .month], from: now)
        var (anio, mes) = orden.first.map { let p = DiasISO.partes(String($0.fecha.prefix(10))); return (p.y, p.m) } ?? (hoy.year!, hoy.month!)
        var saldos = Dictionary(relevantes.map { ($0.id, $0.saldoInicial) }, uniquingKeysWith: { a, _ in a })
        var puntos: [PuntoPatrimonio] = []
        var i = 0
        while anio < hoy.year! || (anio == hoy.year! && mes <= hoy.month!) {
            let fin = String(format: "%04d-%02d-31", anio, mes)
            while i < orden.count && orden[i].fecha.prefix(10) <= fin {
                saldos[orden[i].cuentaId, default: 0] += orden[i].importe
                i += 1
            }
            var activos = 0.0, pasivos = 0.0
            for c in relevantes {
                let saldo = Conversion.convertir(saldos[c.id] ?? 0, de: Divisa(codigo: c.divisa.isEmpty ? nil : c.divisa, fallback: .MXN), a: moneda, tasas: tasas)
                if tiposActivo.contains(c.tipo) { activos += saldo } else { pasivos += abs(min(0, saldo)) }
            }
            puntos.append(PuntoPatrimonio(anio: anio, mes: mes, activos: activos, pasivos: pasivos))
            mes += 1
            if mes == 13 { mes = 1; anio += 1 }
        }
        if let meses, meses > 0 { return Array(puntos.suffix(meses)) }
        return puntos
    }
}
