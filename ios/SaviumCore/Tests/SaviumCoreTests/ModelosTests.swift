import Foundation
import Testing
@testable import SaviumCore

@Suite("Modelos")
struct ModelosTests {
    @Test("decodifica filas de PostgREST en snake_case")
    func decodifica() throws {
        let cuenta = #"{"id":"a","nombre":"Banco","tipo":"Banco","divisa":"MXN","vendida":false,"saldo_inicial":10,"saldo_actual":12.5,"user_id":"u","created_at":"x"}"#
        let c = try JSONDecoder().decode(Cuenta.self, from: Data(cuenta.utf8))
        #expect(c.saldoActual == 12.5 && c.saldoInicial == 10 && !c.vendida)

        let tx = #"{"id":"t","fecha":"2026-08-05","comentario":"Luz","ingreso":0,"gasto":540,"divisa":"MXN","cuenta_id":"a","subcategoria_id":"s"}"#
        let t = try JSONDecoder().decode(Transaccion.self, from: Data(tx.utf8))
        #expect(t.importe == -540 && t.cuentaId == "a" && t.subcategoriaId == "s")

        let sub = #"{"id":"s1","service_name":"Netflix","active":true,"frecuencia":"Mensual","proximo_pago":"2026-09-20","ultimo_pago_monto":199}"#
        #expect(try JSONDecoder().decode(Suscripcion.self, from: Data(sub.utf8)).serviceName == "Netflix")
    }

    @Test("una categoría con tipo null en la BD no rompe la carga")
    func categoriaSinTipo() throws {
        let json = #"[{"id":"c","categoria":"Varios","subcategoria":"Otros","tipo":null,"frecuencia_seguimiento":null}]"#
        let cats = try JSONDecoder().decode([Categoria].self, from: Data(json.utf8))
        #expect(cats.first?.tipo == nil)
        #expect(PorPagar.subcategoriasRelevantes(cats).isEmpty)
    }

    @Test("categorías archivadas: no se ofrecen al apuntar salvo la del movimiento; sin la columna, no archivada")
    func categoriasArchivadas() throws {
        let json = #"[{"id":"a","categoria":"Casa","subcategoria":"Luz","tipo":"Gastos","archivada":false},{"id":"b","categoria":"Casa","subcategoria":"Gas viejo","tipo":"Gastos","archivada":true},{"id":"c","categoria":"Ahorro","subcategoria":"Fondo","tipo":"Aportación"}]"#
        let cats = try JSONDecoder().decode([Categoria].self, from: Data(json.utf8))
        #expect(cats.map(\.archivada) == [false, true, false])
        #expect(Categoria.paraApuntar(cats, tipo: "Gastos").map(\.id) == ["a"])
        #expect(Categoria.paraApuntar(cats, tipo: "Gastos", conservando: "b").map(\.id) == ["a", "b"])
        #expect(Categoria.paraApuntar(cats, tipo: "Aportación").map(\.id) == ["c"])
    }

    @Test("cuentas al apuntar: por uso y luego por nombre; sin vendidas ni archivadas salvo la elegida")
    func cuentasParaApuntar() {
        func c(_ id: String, _ nombre: String, vendida: Bool = false, archivada: Bool = false) -> Cuenta {
            Cuenta(id: id, nombre: nombre, tipo: "Banco", divisa: "MXN", vendida: vendida, saldoInicial: 0, saldoActual: 0, archivada: archivada)
        }
        let todas = [c("a", "Ahorro"), c("b", "Banco"), c("e", "Efectivo"), c("v", "Casa", vendida: true), c("x", "Vieja", archivada: true)]
        let movs = [Transaccion(id: "1", fecha: "2026-12-01", cuentaId: "e"), Transaccion(id: "2", fecha: "2026-12-02", cuentaId: "e"),
                    Transaccion(id: "3", fecha: "2026-12-03", cuentaId: "b")]
        #expect(Cuenta.paraApuntar(todas, movimientos: movs).map(\.id) == ["e", "b", "a"])
        #expect(Cuenta.paraApuntar(todas, movimientos: movs, conservando: "x").map(\.id) == ["e", "b", "a", "x"])
    }

    @Test("codifica la transacción nueva con las columnas de la tabla")
    func codifica() throws {
        let n = NuevaTransaccion(id: "t1", cuentaId: "a", fecha: "2026-10-06", comentario: "Café", ingreso: 0, gasto: 45, subcategoriaId: "s", divisa: "MXN", userId: "u")
        let json = try #require(String(data: JSONEncoder().encode(n), encoding: .utf8))
        for clave in ["\"cuenta_id\"", "\"subcategoria_id\"", "\"user_id\"", "\"fecha\":\"2026-10-06\""] {
            #expect(json.contains(clave), "\(clave)")
        }
    }
}
