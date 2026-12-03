import Foundation
import Testing
@testable import SaviumCore

/// Casos de netWorthHistory.test.ts y de los comparativos mensuales de la web (datos ficticios).
@Suite("Informes")
struct InformesTests {
    let cal = Fixtures.calendarioMX
    var now: Date { Fechas.diaLocal("2026-09-15", calendario: cal)! }
    let tasas: Tasas = [.MXN: 1, .USD: 20, .EUR: 22]

    func cuenta(_ id: String = "a1", tipo: String = "Banco", saldo: Double = 0, divisa: String = "MXN", vendida: Bool = false) -> Cuenta {
        Cuenta(id: id, nombre: "Banco", tipo: tipo, divisa: divisa, vendida: vendida, saldoInicial: saldo, saldoActual: 0)
    }
    func mov(_ fecha: String, _ monto: Double, cuenta: String = "a1") -> Transaccion {
        Transaccion(id: UUID().uuidString, fecha: fecha, ingreso: max(0, monto), gasto: max(0, -monto), cuentaId: cuenta)
    }
    func historial(_ c: [Cuenta], _ m: [Transaccion], meses: Int? = nil) -> [Informes.PuntoPatrimonio] {
        Informes.historialPatrimonio(cuentas: c, movimientos: m, tasas: tasas, moneda: .MXN, now: now, calendario: cal, meses: meses)
    }

    @Test("reconstruye el saldo al cierre de cada mes acumulando movimientos")
    func acumula() {
        let p = historial([cuenta(saldo: 1000)], [mov("2026-07-10", 500), mov("2026-08-31", -200), mov("2026-09-01", 100)])
        #expect(p.map(\.etiqueta) == ["Jul 2026", "Ago 2026", "Sep 2026"])
        #expect(p.map(\.patrimonio) == [1500, 1300, 1400])
    }

    @Test("separa activos y pasivos y excluye propiedades vendidas")
    func activosPasivos() {
        let p = historial([cuenta("b", saldo: 1000), cuenta("tc", tipo: "Tarjeta de Crédito", saldo: -300), cuenta("r", tipo: "Bien Raíz", saldo: 9999, vendida: true)], [])[0]
        #expect(p.activos == 1000 && p.pasivos == 300 && p.patrimonio == 700)
    }

    @Test("convierte cada cuenta a la divisa preferida")
    func convierte() {
        #expect(historial([cuenta(saldo: 100, divisa: "USD")], [])[0].patrimonio == 2000)
    }

    @Test("cubre meses sin movimientos y recorta a los últimos N")
    func recorta() {
        let p = historial([cuenta(saldo: 10)], [mov("2026-03-01", 5)])
        #expect(p.count == 7 && p.allSatisfy { $0.patrimonio == 15 })
        #expect(historial([cuenta(saldo: 10)], [mov("2026-03-01", 5)], meses: 3).map(\.etiqueta) == ["Jul 2026", "Ago 2026", "Sep 2026"])
    }

    @Test("sin cuentas relevantes devuelve vacío")
    func vacio() { #expect(historial([], []).isEmpty) }

    @Test("mensual: meses cerrados, solo la divisa elegida, sin la categoría excluida")
    func mensual() {
        let cats = [Categoria(id: "g1", categoria: "Hogar", subcategoria: "Luz", tipo: "Gastos"),
                    Categoria(id: "g2", categoria: "Compra Venta Inmuebles", subcategoria: "Casa", tipo: "Gastos"),
                    Categoria(id: "i1", categoria: "Trabajo", subcategoria: "Nómina", tipo: "Ingreso")]
        let movs = [
            Transaccion(id: "1", fecha: "2026-08-03", gasto: 100, subcategoriaId: "g1"),
            Transaccion(id: "2", fecha: "2026-08-20", gasto: 50, subcategoriaId: "g1"),
            Transaccion(id: "3", fecha: "2026-08-20", gasto: 999, subcategoriaId: "g2"),
            Transaccion(id: "4", fecha: "2026-08-21", gasto: 7, divisa: "USD", subcategoriaId: "g1"),
            Transaccion(id: "5", fecha: "2026-09-01", gasto: 30, subcategoriaId: "g1"), // mes en curso: fuera
            Transaccion(id: "6", fecha: "2026-07-05", gasto: 200, subcategoriaId: "g1"),
            Transaccion(id: "7", fecha: "2026-07-15", ingreso: 1000, subcategoriaId: "i1"),
        ]
        let g = Informes.mensual(.gastos, movimientos: movs, categorias: cats, divisa: "MXN", meses: 2, now: now, calendario: cal)
        #expect(g.map(\.corta) == ["Jul 26", "Ago 26"])
        #expect(g.map(\.total) == [200, 150])
        #expect(g[1].desglose == [.init(nombre: "Hogar", total: 150)])
        let r = Informes.resumen(g)
        #expect(r.promedio == 175 && r.maximo?.mes == 7 && r.minimo?.mes == 8 && r.tendencia == -25)
        let i = Informes.mensual(.ingresos, movimientos: movs, categorias: cats, divisa: "MXN", meses: 2, now: now, calendario: cal)
        #expect(i.map(\.total) == [1000, 0] && i[0].desglose.first?.nombre == "Nómina")
        #expect(Informes.divisas(.gastos, movimientos: movs) == ["MXN", "USD"])
    }

    @Test("enero mira a los meses del año anterior")
    func cambioDeAnio() {
        let enero = Fechas.diaLocal("2027-01-10", calendario: cal)!
        let m = Informes.mensual(.gastos, movimientos: [], categorias: [], divisa: "MXN", meses: 3, now: enero, calendario: cal)
        #expect(m.map(\.id) == ["2026-10", "2026-11", "2026-12"])
    }
}
