import Foundation
import Testing
@testable import SaviumCore

struct TextoNormalizado: Decodable { let texto: String; let esperado: String }

struct MovimientoFixture: Decodable {
    let id: String; let fecha: String; let comentario: String; let gasto: Double; let ingreso: Double?; let divisa: String; let subcategoriaId: String
    var transaccion: Transaccion {
        Transaccion(id: id, fecha: fecha, comentario: comentario, ingreso: ingreso ?? 0, gasto: gasto, divisa: divisa, subcategoriaId: subcategoriaId)
    }
}

struct FixtureVencimientos: Decodable {
    struct Esperado: Decodable { let ocurrencias: [Vencimientos.Ocurrencia]; let reclamados: [String] }
    struct Caso: Decodable {
        let nombre: String; let now: String; let hasta: String
        let vencimientos: [Vencimiento]; let decisiones: [DecisionVencimiento]; let lecturas: [LecturaKm]
        let transacciones: [MovimientoFixture]; let esperado: Esperado
    }
    let normalizacion: [TextoNormalizado]
    let casos: [Caso]
}

@Suite("Vencimientos")
struct VencimientosTests {
    @Test("fixture compartido vencimientos.json")
    func fixture() throws {
        let f = try Fixtures.cargar("vencimientos", como: FixtureVencimientos.self)
        for n in f.normalizacion { #expect(Vencimientos.normalizarTexto(n.texto) == n.esperado, "\(n.texto)") }
        for c in f.casos {
            let now = try #require(Fechas.horaLocal(c.now, calendario: Fixtures.calendarioMX))
            let r = Vencimientos.evaluar(vencimientos: c.vencimientos, decisiones: c.decisiones, lecturas: c.lecturas,
                                         movimientos: c.transacciones.map(\.transaccion), hasta: c.hasta, now: now, calendario: Fixtures.calendarioMX)
            #expect(r.ocurrencias == c.esperado.ocurrencias, "\(c.nombre)")
            #expect(r.reclamados.sorted() == c.esperado.reclamados, "\(c.nombre)")
        }
    }

    @Test("días ISO: ida y vuelta y meses sin desbordar")
    func dias() {
        #expect(DiasISO.iso(DiasISO.numero("2028-02-29")) == "2028-02-29")
        #expect(DiasISO.sumar("2027-12-31", 1) == "2028-01-01")
        #expect(DiasISO.sumarMeses("2027-01-31", 1) == "2027-02-28")
        #expect(DiasISO.sumarMeses("2027-01-31", -2) == "2026-11-30")
    }
}
