import Foundation
import Testing
@testable import SaviumCore

@Suite("Movimientos")
struct MovimientosTests {
    let cal = Fixtures.calendarioMX

    @Test("agrupa por día respetando el orden de llegada")
    func agrupa() {
        let txs = [Transaccion(id: "a", fecha: "2026-10-06"), Transaccion(id: "b", fecha: "2026-10-06"), Transaccion(id: "c", fecha: "2026-10-05")]
        let g = Movimientos.agruparPorDia(txs)
        #expect(g.map(\.dia) == ["2026-10-06", "2026-10-05"])
        #expect(g[0].movimientos.map(\.id) == ["a", "b"])
    }

    @Test("categorías frecuentes: más usadas primero, empate por la más reciente")
    func frecuentes() {
        let txs = [
            Transaccion(id: "1", fecha: "2026-10-06", subcategoriaId: "cafe"),
            Transaccion(id: "2", fecha: "2026-10-05", subcategoriaId: "super"),
            Transaccion(id: "3", fecha: "2026-10-04", subcategoriaId: "super"),
            Transaccion(id: "4", fecha: "2026-10-03", subcategoriaId: "luz"),
        ]
        #expect(Movimientos.frecuentes(txs, limite: 2) == ["super", "cafe"])
    }

    @Test("formulario: válido solo con importe > 0, cuenta y categoría; gasto o ingreso y divisa de la cuenta")
    func formulario() throws {
        let cuentas = [Cuenta(id: "c1", nombre: "Visa", tipo: "Tarjeta de Crédito", divisa: "USD", vendida: false, saldoInicial: 0, saldoActual: 0)]
        let fecha = try #require(Fechas.horaLocal("2026-10-06T23:30:00", calendario: cal))
        var f = FormularioMovimiento(fecha: fecha)
        #expect(!f.esValido)
        f.importeTexto = "45,5"; f.cuentaId = "c1"; f.subcategoriaId = "cafe"; f.comentario = "  Café  "
        #expect(f.esValido)
        let n = try #require(f.construir(cuentas: cuentas, userId: "u", calendario: cal))
        #expect(n == NuevaTransaccion(id: f.idEnvio, cuentaId: "c1", fecha: "2026-10-06", comentario: "Café", ingreso: 0, gasto: 45.5, subcategoriaId: "cafe", divisa: "USD", userId: "u"))
        f.esGasto = false
        #expect(f.construir(cuentas: cuentas, userId: "u", calendario: cal)?.ingreso == 45.5)
        f.importeTexto = "0"
        #expect(!f.esValido && f.construir(cuentas: cuentas, userId: "u", calendario: cal) == nil)
    }

    @Test("editar: el formulario parte del movimiento y el cambio sigue a la cuenta")
    func editar() throws {
        let cuentas = [Cuenta(id: "mx", nombre: "Banco", tipo: "Banco", divisa: "MXN", vendida: false, saldoInicial: 0, saldoActual: 0),
                       Cuenta(id: "us", nombre: "Dólares", tipo: "Banco", divisa: "USD", vendida: false, saldoInicial: 0, saldoActual: 0)]
        let t = Transaccion(id: "t1", fecha: "2026-09-21", comentario: "Súper", gasto: 1234.5, divisa: "MXN", cuentaId: "mx", subcategoriaId: "s")
        var f = FormularioMovimiento(editando: t, tipoCategoria: "Gastos", calendario: cal)
        #expect(f.editando && f.idEnvio == "t1" && f.esGasto && f.tipoCategoria == "Gastos")
        #expect(f.importe == 1234.5 && f.comentario == "Súper" && f.cuentaId == "mx" && f.subcategoriaId == "s")
        #expect(Fechas.isoLocal(f.fecha, calendario: cal) == "2026-09-21")
        f.cuentaId = "us"; f.importeTexto = "20"
        #expect(f.cambios(cuentas: cuentas, calendario: cal) == CambioTransaccion(cuentaId: "us", fecha: "2026-09-21", comentario: "Súper",
                                                                                  ingreso: 0, gasto: 20, subcategoriaId: "s", divisa: "USD"))
    }

    @Test("editar un reembolso o una aportación conserva su tipo y su lado")
    func editarEspeciales() throws {
        let cuentas = [Cuenta(id: "mx", nombre: "Banco", tipo: "Banco", divisa: "MXN", vendida: false, saldoInicial: 0, saldoActual: 0)]
        let reembolso = Transaccion(id: "r", fecha: "2026-09-21", ingreso: 300, cuentaId: "mx", subcategoriaId: "s")
        let r = FormularioMovimiento(editando: reembolso, tipoCategoria: "Gastos", calendario: cal)
        #expect(r.esReembolso && r.tipoCategoria == "Gastos")
        #expect(r.cambios(cuentas: cuentas, calendario: cal)?.ingreso == 300)
        let aportacion = Transaccion(id: "a", fecha: "2026-09-21", ingreso: 500, cuentaId: "mx", subcategoriaId: "s")
        let a = FormularioMovimiento(editando: aportacion, tipoCategoria: "Aportación", calendario: cal)
        #expect(a.tipoCategoria == "Aportación" && a.cambios(cuentas: cuentas, calendario: cal)?.ingreso == 500)
        let retiro = Transaccion(id: "b", fecha: "2026-09-21", gasto: 500, cuentaId: "mx", subcategoriaId: "s")
        let b = FormularioMovimiento(editando: retiro, tipoCategoria: "Retiro", calendario: cal)
        #expect(b.tipoCategoria == "Retiro" && b.cambios(cuentas: cuentas, calendario: cal)?.gasto == 500)
    }

    @Test("apuntar una aportación va en ingreso y un retiro en gasto; «apuntar otro» conserva el tipo")
    func crearAportacionYRetiro() throws {
        let cuentas = [Cuenta(id: "mx", nombre: "Banco", tipo: "Banco", divisa: "MXN", vendida: false, saldoInicial: 0, saldoActual: 0)]
        var f = FormularioMovimiento(fecha: .now, cuentaId: "mx")
        f.importeTexto = "1000"; f.subcategoriaId = "s"
        f.tipo = .aportacion
        #expect(f.tipoCategoria == "Aportación" && !f.esGasto)
        let a = try #require(f.construir(cuentas: cuentas, userId: "u", calendario: cal))
        #expect(a.ingreso == 1000 && a.gasto == 0)
        f.tipo = .retiro
        #expect(f.tipoCategoria == "Retiro" && f.esGasto)
        let r = try #require(f.construir(cuentas: cuentas, userId: "u", calendario: cal))
        #expect(r.gasto == 1000 && r.ingreso == 0)
        #expect(f.siguiente().tipo == .retiro)
    }

    @Test("Review Focus 2: un reintento envía el mismo id, así la BD rechaza el duplicado")
    func mismoIdEnReintentos() throws {
        let cuentas = [Cuenta(id: "c1", nombre: "Efectivo", tipo: "Efectivo", divisa: "MXN", vendida: false, saldoInicial: 0, saldoActual: 0)]
        var f = FormularioMovimiento(fecha: .now)
        f.importeTexto = "1"; f.cuentaId = "c1"; f.subcategoriaId = "s"
        let a = try #require(f.construir(cuentas: cuentas, userId: "u", calendario: Fixtures.calendarioMX))
        let b = try #require(f.construir(cuentas: cuentas, userId: "u", calendario: Fixtures.calendarioMX))
        #expect(a.id == b.id)
        #expect(FormularioMovimiento(fecha: .now).idEnvio != f.idEnvio)
        let json = try #require(String(data: JSONEncoder().encode(a), encoding: .utf8))
        #expect(json.contains("\"id\":\"\(a.id)\""))
    }

    @Test("borrar: se quita al momento y, si falla, vuelve a su sitio")
    func quitarYReponer() {
        let txs = [Transaccion(id: "a", fecha: "2026-10-08"), Transaccion(id: "b", fecha: "2026-10-08"), Transaccion(id: "c", fecha: "2026-10-07")]
        let q = Movimientos.quitar("b", de: txs)
        #expect(q.filas.map(\.id) == ["a", "c"])
        let quitada = try! #require(q.quitada)
        #expect(Movimientos.reponer(quitada, en: q.filas).map(\.id) == ["a", "b", "c"])
        #expect(Movimientos.quitar("x", de: txs).quitada == nil)
    }
}
