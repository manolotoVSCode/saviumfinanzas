import Foundation
import Testing
@testable import SaviumCore

@Suite("Avisos locales")
struct AvisosTests {
    let cal = Fixtures.calendarioMX
    var now: Date { Fechas.horaLocal("2027-04-20T10:00:00", calendario: cal)! }

    func venc(_ id: String, fecha: String, avisos: [Int]?, clase: String = "pago", activa: Bool = true) throws -> Vencimiento {
        var o: [String: Any] = ["id": id, "clase": clase, "concepto": "Seguro \(id)", "ancla": "fija", "fecha": fecha, "divisa": "MXN",
                                "categoria_ids": [String](), "activa": activa, "archivado": false, "created_at": "2026-01-01T00:00:00Z", "importe": 1000.0]
        if let avisos { o["avisos"] = avisos }
        return try JSONDecoder().decode(Vencimiento.self, from: JSONSerialization.data(withJSONObject: o))
    }
    func ev(_ v: [Vencimiento]) -> Vencimientos.Evaluacion {
        Vencimientos.evaluar(vencimientos: v, decisiones: [], lecturas: [], movimientos: [], hasta: "2027-12-31", now: now, calendario: cal)
    }

    @Test("vencimiento: sus días de aviso tal cual, a las 9, solo los futuros y sin importes")
    func vencimiento() throws {
        let v = [try venc("a", fecha: "2027-05-10", avisos: [30, 15, 3])]
        let p = Avisos.plan(vencimientos: v, evaluacion: ev(v), porPagar: [], now: now, calendario: cal)
        // 30 días antes (10 abr) ya pasó.
        #expect(p.map(\.titulo) == ["Vence en 15 días", "Vence en 3 días"])
        #expect(Fechas.isoLocal(p[0].fecha, calendario: cal) == "2027-04-25")
        #expect(cal.component(.hour, from: p[0].fecha) == 9)
        #expect(p.allSatisfy { !$0.cuerpo.contains("1000") && !$0.cuerpo.contains("1,000") })
        #expect(p[0].cuerpo.hasPrefix("Seguro a · 10"))
    }

    @Test("sin avisos guardados usa los de la web; los inactivos no avisan")
    func porDefecto() throws {
        let v = [try venc("a", fecha: "2027-07-01", avisos: nil), try venc("b", fecha: "2027-05-01", avisos: [3], activa: false)]
        let p = Avisos.plan(vencimientos: v, evaluacion: ev(v), porPagar: [], now: now, calendario: cal)
        #expect(p.map(\.titulo) == ["Vence en 60 días", "Vence en 30 días", "Vence en 15 días", "Vence en 3 días"])
    }

    @Test("sin días de aviso no avisa, y los cobros próximos tampoco (como alertas.ts)")
    func comoLaWeb() throws {
        let v = [try venc("a", fecha: "2027-06-01", avisos: []), try venc("c", fecha: "2027-06-01", avisos: [30], clase: "cobro")]
        #expect(Avisos.plan(vencimientos: v, evaluacion: ev(v), porPagar: [], now: now, calendario: cal).isEmpty)
    }

    @Test("pagos: 3 días antes; sin tarjetas ni vencimientos (ya avisan aparte)")
    func pagos() {
        let f = [
            FilaPorPagar(id: "sub-1", concepto: "Netflix", tipo: .suscripcion, monto: 299, divisa: .MXN, fechaEstimada: Fechas.diaLocal("2027-04-25", calendario: cal)!, detalle: nil),
            FilaPorPagar(id: "card-1", concepto: "Tarjeta", tipo: .tarjeta, monto: 1, divisa: .MXN, fechaEstimada: Fechas.diaLocal("2027-05-05", calendario: cal)!, detalle: nil),
            FilaPorPagar(id: "venc-1", concepto: "Seguro", tipo: .vencimiento, monto: 1, divisa: .MXN, fechaEstimada: Fechas.diaLocal("2027-05-05", calendario: cal)!, detalle: nil),
        ]
        let p = Avisos.plan(vencimientos: [], evaluacion: ev([]), porPagar: f, now: now, calendario: cal)
        #expect(p.map(\.id) == ["aviso-pago-sub-1-3"])
        #expect(p.map(\.titulo) == ["Pago en 3 días"])
        #expect(p.allSatisfy { $0.destino == "pagar" })
    }

    @Test("como mucho 60, los más cercanos")
    func tope() throws {
        let v = try (0..<40).map { try venc("v\($0)", fecha: "2027-06-\(String(format: "%02d", $0 % 28 + 1))", avisos: [30, 15, 3]) }
        let p = Avisos.plan(vencimientos: v, evaluacion: ev(v), porPagar: [], now: now, calendario: cal)
        #expect(p.count == Avisos.maximo)
        #expect(zip(p, p.dropFirst()).allSatisfy { $0.fecha <= $1.fecha })
    }
}
