import Foundation

/// Port de src/lib/finance/vencimientos/presentacion.ts: la lista «Por fecha» de la pantalla Vencimientos.
public enum VencimientosPresentacion {
    public enum Estado: String, Sendable {
        case cubierto, proximo, pendienteImportar, vencido, sinConfirmar, porConfirmar, inactivo

        init(_ e: Vencimientos.Estado) {
            switch e {
            case .cubierto: self = .cubierto
            case .proximo: self = .proximo
            case .pendienteImportar: self = .pendienteImportar
            case .vencido: self = .vencido
            case .sinConfirmar: self = .sinConfirmar
            case .porConfirmar: self = .porConfirmar
            }
        }

        /// Mismos textos que ListaPorFecha.tsx.
        public var texto: String {
            switch self {
            case .proximo: "Próximo"
            case .pendienteImportar: "Pendiente de importar"
            case .vencido: "Vencido"
            case .porConfirmar: "Por confirmar"
            case .sinConfirmar: "Sin confirmar"
            case .cubierto: "Cubierto"
            case .inactivo: "Inactivo"
            }
        }
    }

    public struct PagoHistorial: Sendable, Hashable {
        public let ocurrencia: String
        public let fecha: String
        public let importe: Double?
        public let movimientoId: String?
        /// Comentario del movimiento, cuando se conoce (anuales detectados).
        public let comentario: String?
    }

    public struct Fila: Sendable, Identifiable {
        public let id: String
        public let fecha: String
        public let concepto: String
        public let importe: Double?
        public let divisa: String
        public let firme: Bool
        public let estado: Estado
        public let historial: [PagoHistorial]
        /// Uno de los dos: vencimiento declarado o anual detectado.
        public let vencimiento: Vencimiento?
        public let grupo: AnualesDetectados.Grupo?
        /// Pagos «inactivos o cubiertos»: la web los oculta salvo con «Ver inactivos».
        public var apagada: Bool { estado == .inactivo || estado == .cubierto }

        /// Pagos y cobros se cierran solos con los movimientos importados: etiqueta como etiquetaDe() de ListaPorFecha.tsx (web 11.8).
        public var etiqueta: String {
            guard let clase = vencimiento?.clase, clase == "pago" || clase == "cobro" else { return estado.texto }
            let cobro = clase == "cobro"
            switch estado {
            case .pendienteImportar: return "Fecha pasada · falta importar"
            case .vencido: return cobro ? "No se ha cobrado" : "No se ha pagado"
            case .sinConfirmar: return cobro ? "Sin cobro encontrado" : "Sin pago encontrado"
            case .cubierto: return cobro ? "Cobrado" : "Pagado"
            default: return estado.texto
            }
        }

        /// Explicación de la web para pagos y cobros sin cerrar; `corte` es el último día del mes anterior, ya formateado.
        public func nota(corte: String) -> String? {
            guard let clase = vencimiento?.clase, clase == "pago" || clase == "cobro" else { return nil }
            switch estado {
            case .pendienteImportar: return "Tus movimientos llegan hasta el \(corte); se cerrará solo al importar el mes."
            case .vencido: return "No hay \(clase == "cobro" ? "un cobro" : "un pago") que coincida en los movimientos importados hasta el \(corte)."
            default: return nil
            }
        }
    }

    static func historial(_ v: Vencimiento, _ ev: Vencimientos.Evaluacion) -> [PagoHistorial] {
        ev.ocurrencias.filter { $0.vencimientoId == v.id && $0.estado == .cubierto }
            .map { PagoHistorial(ocurrencia: $0.ocurrencia, fecha: $0.hechoEl ?? $0.fecha, importe: $0.importeCubierto, movimientoId: $0.cubiertoPor, comentario: nil) }
            .sorted { $0.ocurrencia > $1.ocurrencia }
    }

    /// Vencimientos (lo atrasado y lo siguiente) y anuales detectados que no pertenecen a ninguno, por fecha.
    public static func filasPorFecha(vencimientos: [Vencimiento], evaluacion ev: Vencimientos.Evaluacion, grupos: [AnualesDetectados.Grupo],
                                     inactivos: Set<String>, now: Date, calendario: Calendar) -> [Fila] {
        var filas: [Fila] = []
        for v in vencimientos where !v.archivado {
            let hist = historial(v, ev)
            if !v.activa {
                filas.append(Fila(id: v.id, fecha: v.fecha, concepto: v.concepto, importe: v.importe, divisa: v.divisa, firme: false,
                                  estado: .inactivo, historial: hist, vencimiento: v, grupo: nil))
                continue
            }
            let suyas = ev.ocurrencias.filter { $0.vencimientoId == v.id }
            let abiertas = suyas.filter { $0.estado != .cubierto && $0.estado != .sinConfirmar }
            let proxima = abiertas.first { $0.estado == .proximo }
            let visibles = abiertas.filter { $0.estado != .proximo || $0 == proxima }
            for o in visibles.isEmpty ? Array(suyas.suffix(1)) : visibles {
                filas.append(Fila(id: "\(v.id):\(o.ocurrencia)", fecha: o.fecha, concepto: v.concepto, importe: o.importe, divisa: v.divisa, firme: o.firme,
                                  estado: Estado(o.estado), historial: hist, vencimiento: v, grupo: nil))
            }
        }
        let hoy = Fechas.isoLocal(now, calendario: calendario)
        let corte = Fechas.isoLocal(Fechas.finMesAnterior(now, calendario: calendario), calendario: calendario)
        for g in AnualesDetectados.vigentes(grupos, inactivos: [], reclamados: ev.reclamados, now: now, calendario: calendario) {
            let fecha = Fechas.isoLocal(g.proximo, calendario: calendario)
            let estado: Estado = inactivos.contains(g.id) ? .inactivo : fecha >= hoy ? .proximo : fecha > corte ? .pendienteImportar : .vencido
            filas.append(Fila(id: g.id, fecha: fecha, concepto: g.concepto.isEmpty ? "\(g.categoria.categoria) · \(g.categoria.subcategoria)" : g.concepto,
                              importe: g.monto, divisa: g.divisa, firme: false, estado: estado,
                              historial: g.historial.map { PagoHistorial(ocurrencia: $0.fecha, fecha: $0.fecha, importe: $0.monto, movimientoId: nil, comentario: $0.comentario) },
                              vencimiento: nil, grupo: g))
        }
        return filas.sorted { ($0.fecha, $0.id) < ($1.fecha, $1.id) }
    }

    /// Lo que cuesta un año en la divisa de `convertir`. Los pagos únicos no se anualizan.
    public static func totalAnual(vencimientos: [Vencimiento], evaluacion ev: Vencimientos.Evaluacion, grupos: [AnualesDetectados.Grupo],
                                  inactivos: Set<String>, now: Date, calendario: Calendar,
                                  convertir: (Double, String) -> Double) -> (pagos: Double, mantenimiento: Double) {
        var pagos = 0.0, mantenimiento = 0.0
        for v in vencimientos where v.activa && !v.archivado {
            guard let meses = v.cadaMeses, meses != 0, v.clase == "pago" || v.clase == "mantenimiento" else { continue }
            let ultima = ev.ocurrencias.last { $0.vencimientoId == v.id }
            let anual = convertir((ultima?.importe ?? v.importe ?? 0) * (12 / Double(meses)), v.divisa)
            if v.clase == "pago" { pagos += anual } else { mantenimiento += anual }
        }
        for g in AnualesDetectados.vigentes(grupos, inactivos: inactivos, reclamados: ev.reclamados, now: now, calendario: calendario) {
            pagos += convertir(g.monto, g.divisa)
        }
        return (pagos, mantenimiento)
    }

    /// Lo que pide atención: vencidos y por confirmar (insigniaVencimientos).
    public static func insignia(_ ev: Vencimientos.Evaluacion) -> Int {
        ev.ocurrencias.filter { $0.estado == .vencido || $0.estado == .porConfirmar }.count
    }
}
