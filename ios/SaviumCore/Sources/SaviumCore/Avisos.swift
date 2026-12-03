import Foundation

/// Notificaciones locales de vencimientos y pagos: qué avisar y cuándo. Nunca llevan importes
/// (se ven con el iPhone bloqueado).
public enum Avisos {
    public struct Aviso: Sendable, Equatable, Identifiable {
        public let id: String
        public let fecha: Date
        public let titulo: String
        public let cuerpo: String
        /// "vencimientos" o "pagar": qué pantalla abre al tocarlo.
        public let destino: String
    }

    /// Los mismos que propone la web al crear un vencimiento.
    public static let diasPorDefecto = [60, 30, 15, 3]
    /// Días antes de un pago de Por pagar (suscripciones, provisiones, préstamos…).
    public static let diasPago = [3]
    /// iOS guarda como mucho 64 pendientes por app; se deja margen.
    public static let maximo = 60
    public static let hora = 9

    static let mx = Locale(identifier: "es_MX")

    static func titulo(_ clase: String, dias: Int) -> String {
        let que = clase == "mantenimiento" ? "Mantenimiento" : clase == "cobro" ? "Cobro" : clase == "documento" ? "Caduca" : "Vence"
        let cuando = dias == 0 ? "hoy" : dias == 1 ? "mañana" : "en \(dias) días"
        return "\(que) \(cuando)"
    }

    public static func plan(vencimientos: [Vencimiento], evaluacion: Vencimientos.Evaluacion, porPagar: [FilaPorPagar],
                            now: Date, calendario: Calendar) -> [Aviso] {
        var salida: [Aviso] = []
        func a(_ dia: Date, _ dias: Int) -> Date? {
            guard let d = calendario.date(byAdding: .day, value: -dias, to: calendario.startOfDay(for: dia)),
                  let h = calendario.date(bySettingHour: hora, minute: 0, second: 0, of: d), h > now else { return nil }
            return h
        }
        let porId = Dictionary(vencimientos.map { ($0.id, $0) }, uniquingKeysWith: { $1 })
        // Como alertas.ts: los días de aviso de cada vencimiento tal cual (vacío = sin avisos) y nunca los cobros próximos.
        for o in evaluacion.ocurrencias where o.estado == .proximo {
            guard let v = porId[o.vencimientoId], v.activa, !v.archivado, v.clase != "cobro",
                  let dia = Fechas.diaLocal(o.fecha, calendario: calendario) else { continue }
            let fecha = dia.formatted(.dateTime.day().month(.wide).locale(mx))
            for dias in Set(v.avisos ?? diasPorDefecto).sorted(by: >) where dias >= 0 {
                guard let cuando = a(dia, dias) else { continue }
                salida.append(Aviso(id: "aviso-venc-\(v.id)-\(o.ocurrencia)-\(dias)", fecha: cuando, titulo: titulo(v.clase, dias: dias),
                                    cuerpo: "\(v.concepto) · \(fecha)", destino: "vencimientos"))
            }
        }
        let hoy = calendario.startOfDay(for: now)
        for f in porPagar where f.tipo != .vencimiento && f.tipo != .tarjeta && f.fechaEstimada >= hoy {
            let fecha = f.fechaEstimada.formatted(.dateTime.day().month(.wide).locale(mx))
            for dias in diasPago {
                guard let cuando = a(f.fechaEstimada, dias) else { continue }
                salida.append(Aviso(id: "aviso-pago-\(f.id)-\(dias)", fecha: cuando, titulo: dias == 0 ? "Pago hoy" : "Pago en \(dias) días",
                                    cuerpo: "\(f.concepto) · \(fecha)", destino: "pagar"))
            }
        }
        return Array(salida.sorted { ($0.fecha, $0.id) < ($1.fecha, $1.id) }.prefix(maximo))
    }
}
