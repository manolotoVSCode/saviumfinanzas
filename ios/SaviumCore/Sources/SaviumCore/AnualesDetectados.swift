import Foundation

/// Port de groupAnnualPayments y anualesVigentes (src/lib/finance/annualPayments.ts; fixture shared/fixtures/anuales.json).
public enum AnualesDetectados {
    public struct Grupo: Sendable, Identifiable {
        /// `<categoría>-<concepto normalizado>`, igual que en la web y en anuales_inactivos.
        public let id: String
        public let categoria: Categoria
        public let concepto: String
        public let lastId: String
        public let divisa: String
        public let monto: Double
        public let proximo: Date
        /// Todos sus pagos, del más reciente al más antiguo (history en la web).
        public let historial: [Pago]
        /// Días ISO del último pago y del próximo, y cuántos pagos tiene.
        let ultimoDia: String, proximoDia: String, pagos: Int
    }

    public struct Pago: Sendable, Hashable {
        public let fecha: String
        public let monto: Double
        public let comentario: String
    }

    static let diasVencido = 30

    /// Contrato con la web: \d y \w solo ASCII, \s de JavaScript y corte a 30 unidades UTF-16.
    public static func normalizar(_ comentario: String) -> String {
        func sin(_ patron: String, _ s: String) -> String { s.replacingOccurrences(of: patron, with: "", options: .regularExpression) }
        let t = sin("[0-9]{1,2}/[0-9]{1,2}", sin("[0-9]{4}", comentario.lowercased()))
        let vocales = Set("áéíóúñ".unicodeScalars)
        func espacio(_ u: Unicode.Scalar) -> Bool {
            (0x09...0x0D).contains(u.value) || [0x20, 0xA0, 0x1680, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF].contains(u.value) || (0x2000...0x200A).contains(u.value)
        }
        var salida = String.UnicodeScalarView()
        var hueco = false
        for u in t.unicodeScalars {
            if espacio(u) { hueco = true; continue }
            guard u.isASCII && (("a"..."z").contains(u) || ("A"..."Z").contains(u) || ("0"..."9").contains(u) || u == "_") || vocales.contains(u) else { continue }
            if hueco && !salida.isEmpty { salida.append(" ") }
            hueco = false
            salida.append(u)
        }
        return String(String.UnicodeScalarView(salida.prefix(30)))
    }

    public static func grupos(categorias: [Categoria], movimientos: [Transaccion], calendario: Calendar) -> [Grupo] {
        var salida: [Grupo] = []
        for cat in categorias where cat.tipo == "Gastos" && cat.frecuenciaSeguimiento == "anual" {
            let suyos = movimientos.filter { $0.subcategoriaId == cat.id && $0.gasto > 0 }.enumerated()
                .sorted { a, b in a.element.fecha != b.element.fecha ? a.element.fecha > b.element.fecha : a.offset < b.offset }.map(\.element)
            var orden: [String] = []
            var ultimo: [String: Transaccion] = [:]
            var pagos: [String: Int] = [:]
            var historial: [String: [Pago]] = [:]
            for t in suyos {
                let clave = normalizar(t.comentario)
                pagos[clave, default: 0] += 1
                historial[clave, default: []].append(Pago(fecha: String(t.fecha.prefix(10)), monto: t.gasto, comentario: t.comentario))
                if ultimo[clave] == nil { orden.append(clave); ultimo[clave] = t }
            }
            for clave in orden {
                let t = ultimo[clave]!
                let p = DiasISO.partes(t.fecha)
                // setFullYear de JavaScript: 29-feb + 1 año = 1-mar.
                let proximo = p.m == 2 && p.d == 29 ? String(format: "%04d-03-01", p.y + 1) : String(format: "%04d-%02d-%02d", p.y + 1, p.m, p.d)
                salida.append(Grupo(id: "\(cat.id)-\(clave)", categoria: cat, concepto: t.comentario, lastId: t.id, divisa: t.divisa, monto: t.gasto,
                                    proximo: Fechas.diaLocal(proximo, calendario: calendario)!, historial: historial[clave]!, ultimoDia: String(t.fecha.prefix(10)), proximoDia: proximo, pagos: pagos[clave]!))
            }
        }
        return salida.enumerated().sorted { a, b in a.element.proximo != b.element.proximo ? a.element.proximo < b.element.proximo : a.offset < b.offset }.map(\.element)
    }

    /// Grupos que continúan con otro texto (ver renombrados en annualPayments.ts).
    static func renombrados(_ grupos: [Grupo]) -> Set<String> {
        var salida = Set<String>()
        for n in grupos where n.pagos == 1 {
            let viejos = grupos.filter { g in
                g.id != n.id && g.categoria.id == n.categoria.id && g.divisa == n.divisa && g.ultimoDia < n.ultimoDia
                    && abs(n.monto / g.monto - 1) <= 0.35 && abs(DiasISO.entre(n.ultimoDia, g.proximoDia)) <= 60
            }
            if viejos.count == 1 { salida.insert(viejos[0].id) }
        }
        return salida
    }

    /// Ni desactivados, ni cubiertos por un vencimiento, ni abandonados.
    public static func vigentes(_ grupos: [Grupo], inactivos: Set<String>, reclamados: Set<String>, now: Date, calendario: Calendar) -> [Grupo] {
        let corte = Fechas.isoLocal(Fechas.finMesAnterior(now, calendario: calendario), calendario: calendario)
        let minimo = Fechas.diaLocal(DiasISO.sumar(corte, -diasVencido), calendario: calendario)!
        let otros = renombrados(grupos.filter { !reclamados.contains($0.lastId) })
        return grupos.filter { !inactivos.contains($0.id) && !otros.contains($0.id) && !reclamados.contains($0.lastId) && $0.proximo >= minimo }
    }
}
