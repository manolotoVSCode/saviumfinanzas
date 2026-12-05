import Foundation
import Testing
@testable import SaviumCore

/// Port de los casos de src/lib/finance/vencimientos/presentacion.test.ts (datos ficticios).
@Suite("Vencimientos: presentación")
struct VencimientosPresentacionTests {
    let cal = Fixtures.calendarioMX
    var now: Date { Fechas.diaLocal("2027-04-20", calendario: cal)! } // corte 2027-03-31
    let cats = [Categoria(id: "s1", categoria: "Seguros", subcategoria: "Coche", tipo: "Gastos", frecuenciaSeguimiento: "anual")]

    func venc(_ over: [String: Any?]) throws -> Vencimiento {
        var base: [String: Any?] = [
            "id": "v", "activo_id": nil, "clase": "pago", "tipo": "otro", "concepto": "Concepto", "ancla": "fija", "fecha": "2027-03-31",
            "cada_meses": nil, "cada_km": nil, "ultimo_km": nil, "cita": nil, "importe": nil, "importe_de": nil, "divisa": "MXN",
            "categoria_ids": [String](), "texto": nil, "proveedor": nil, "pronto_pago": nil, "pronto_pago_de": nil, "avisos": [60, 30, 15, 3],
            "enlace": nil, "activa": true, "archivado": false, "created_at": "2026-01-01T00:00:00Z",
        ]
        for (k, v) in over { base[k] = v }
        let limpio = base.mapValues { $0 ?? NSNull() }
        return try JSONDecoder().decode(Vencimiento.self, from: JSONSerialization.data(withJSONObject: limpio))
    }
    func pago(_ over: [String: Any?] = [:]) throws -> Vencimiento {
        var o: [String: Any?] = ["importe": 1000.0, "cada_meses": 12, "categoria_ids": ["s1"], "texto": "seguro"]
        for (k, v) in over { o[k] = v }
        return try venc(o)
    }
    func mov(_ id: String, _ fecha: String, _ gasto: Double, _ comentario: String = "", divisa: String = "MXN") -> Transaccion {
        Transaccion(id: id, fecha: fecha, comentario: comentario, gasto: gasto, divisa: divisa, cuentaId: "c", subcategoriaId: "s1")
    }
    func dec(_ id: String = "d", vencimiento: String, ocurrencia: String = "2027-03-31", fechaReal: String? = nil) -> DecisionVencimiento {
        DecisionVencimiento(id: id, vencimientoId: vencimiento, ocurrencia: ocurrencia, tipo: "hecho", fechaReal: fechaReal, transaccionId: nil)
    }

    func filas(_ v: [Vencimiento], _ t: [Transaccion] = [], _ d: [DecisionVencimiento] = [], inactivos: Set<String> = []) -> [VencimientosPresentacion.Fila] {
        let ev = Vencimientos.evaluar(vencimientos: v, decisiones: d, lecturas: [], movimientos: t, hasta: "2027-04-20", now: now, calendario: cal)
        return VencimientosPresentacion.filasPorFecha(vencimientos: v, evaluacion: ev, grupos: AnualesDetectados.grupos(categorias: cats, movimientos: t, calendario: cal),
                                                      inactivos: inactivos, now: now, calendario: cal)
    }
    func claves(_ f: [VencimientosPresentacion.Fila]) -> [String] { f.map { "\($0.fecha) \($0.id) \($0.estado.rawValue)" } }

    @Test("vencimientos y detectados, por fecha")
    func porFecha() throws {
        #expect(claves(filas([try pago(["id": "a", "fecha": "2027-06-01", "texto": "otro"])], [mov("t", "2026-05-10", 50, "ANUAL")]))
                == ["2027-05-10 s1-anual proximo", "2027-06-01 a:2027-06-01 proximo"])
    }

    @Test("un detectado reclamado no sale")
    func reclamado() throws {
        #expect(claves(filas([try pago(["id": "a", "fecha": "2027-05-10"])], [mov("t", "2026-05-10", 1000, "SEGURO")])) == ["2027-05-10 a:2027-05-10 proximo"])
    }

    @Test("lo atrasado sale además del siguiente")
    func atrasado() throws {
        #expect(claves(filas([try pago(["id": "a", "fecha": "2027-03-15", "cada_meses": 1])]))
                == ["2027-03-15 a:2027-03-15 vencido", "2027-04-15 a:2027-04-15 pendienteImportar", "2027-05-15 a:2027-05-15 proximo"])
    }

    @Test("pagos y cobros dicen qué se sabe por los movimientos (web 11.8); el resto conserva su texto")
    func etiquetasPagoCobro() throws {
        let p = filas([try pago(["id": "a", "fecha": "2027-03-15", "cada_meses": 1])])
        #expect(p.map(\.etiqueta) == ["No se ha pagado", "Fecha pasada · falta importar", "Próximo"])
        #expect(p[0].nota(corte: "31 mar 2027") == "No hay un pago que coincida en los movimientos importados hasta el 31 mar 2027.")
        #expect(p[1].nota(corte: "31 mar 2027") == "Tus movimientos llegan hasta el 31 mar 2027; se cerrará solo al importar el mes.")
        #expect(p[2].nota(corte: "31 mar 2027") == nil)
        let c = filas([try pago(["id": "c", "clase": "cobro", "fecha": "2027-03-15", "cada_meses": 1])])
        #expect(c.first?.etiqueta == "No se ha cobrado")
        let d = filas([try venc(["id": "d", "clase": "documento", "fecha": "2027-03-15"])])
        #expect(d.first.map { $0.etiqueta == $0.estado.texto } == true)
        #expect(d.first?.nota(corte: "31 mar 2027") == nil)
    }

    @Test("sin confirmar no ocupa sitio")
    func sinConfirmar() throws {
        #expect(claves(filas([try pago(["id": "a", "fecha": "2026-06-30"])])) == ["2027-06-30 a:2027-06-30 proximo"])
    }

    @Test("único cubierto, en pausa e inactivo salen marcados; archivado no")
    func marcados() throws {
        let v = [try pago(["id": "a", "cada_meses": nil]), try pago(["id": "b", "activa": false, "fecha": "2027-08-01"]), try pago(["id": "c", "archivado": true])]
        #expect(claves(filas(v, [mov("t", "2026-05-10", 50, "ANUAL")], [dec(vencimiento: "a")], inactivos: ["s1-anual"]))
                == ["2027-03-31 a:2027-03-31 cubierto", "2027-05-10 s1-anual inactivo", "2027-08-01 b inactivo"])
    }

    @Test("un detectado se juzga con el corte, y el abandonado no sale")
    func corte() {
        func estados(_ fecha: String) -> [String] { filas([], [mov("t", fecha, 50, "ANUAL")]).map(\.estado.rawValue) }
        #expect(estados("2026-04-10") == ["pendienteImportar"])
        #expect(estados("2026-03-20") == ["vencido"])
        #expect(estados("2026-02-01") == [])
    }

    @Test("historial: pagos que lo cubrieron y marcas, lo último primero")
    func historial() throws {
        let f = filas([try pago(["id": "a", "fecha": "2027-03-31"])], [mov("t", "2026-03-20", 900, "SEGURO")],
                      [dec("dx", vencimiento: "a", fechaReal: "2027-03-30")])[0]
        #expect(f.historial == [
            .init(ocurrencia: "2027-03-31", fecha: "2027-03-30", importe: nil, movimientoId: nil, comentario: nil),
            .init(ocurrencia: "2026-03-31", fecha: "2026-03-31", importe: 900, movimientoId: "t", comentario: nil),
        ])
    }

    @Test("total anual: anualiza, convierte y separa el mantenimiento")
    func totalAnual() throws {
        let v = [
            try pago(["id": "a", "fecha": "2027-06-01", "texto": "x"]), try pago(["id": "b", "fecha": "2027-05-01", "cada_meses": 1, "importe": 10.0, "divisa": "USD", "texto": "y"]),
            try pago(["id": "c", "fecha": "2027-05-01", "cada_meses": 2, "importe": 5.0, "texto": "z"]), try pago(["id": "d", "cada_meses": nil, "fecha": "2027-05-01", "texto": "w"]),
            try pago(["id": "e", "activa": false]), try pago(["id": "f", "clase": "cobro"]), try pago(["id": "g", "importe": nil, "texto": "q"]),
            try venc(["id": "m", "clase": "mantenimiento", "ancla": "ultima_vez", "cada_meses": 6, "importe": 300.0, "fecha": "2027-01-01"]),
        ]
        let t = [mov("t", "2026-05-10", 50, "ANUAL"), mov("u", "2026-06-10", 70, "FUERA")]
        let ev = Vencimientos.evaluar(vencimientos: v, decisiones: [], lecturas: [], movimientos: t, hasta: "2027-04-20", now: now, calendario: cal)
        let total = VencimientosPresentacion.totalAnual(vencimientos: v, evaluacion: ev, grupos: AnualesDetectados.grupos(categorias: cats, movimientos: t, calendario: cal),
                                                        inactivos: ["s1-fuera"], now: now, calendario: cal) { n, de in de == "USD" ? n * 20 : n }
        let esperado: Double = 1000 + 2400 + 30 + 50 // a + b (10 USD × 12 × 20) + c (5 × 6) + anual detectado
        #expect(total.pagos == esperado)
        #expect(total.mantenimiento == 600)
    }

    @Test("insignia: vencidos y por confirmar")
    func insignia() throws {
        let v = [try pago(["id": "a", "fecha": "2027-03-31"]), try pago(["id": "b", "fecha": "2027-04-10", "texto": "nada"]), try pago(["id": "c", "fecha": "2027-04-01", "texto": "dudoso"])]
        let ev = Vencimientos.evaluar(vencimientos: v, decisiones: [], lecturas: [], movimientos: [mov("t", "2027-04-02", 9999, "DUDOSO")],
                                      hasta: "2027-04-20", now: now, calendario: cal)
        #expect(VencimientosPresentacion.insignia(ev) == 2)
    }
}
