import Foundation
import Testing
@testable import SaviumCore

struct FixtureAnuales: Decodable {
    struct Cat: Decodable { let id: String; let categoria: String; let subcategoria: String; let tipo: String; let frecuencia_seguimiento: String? }
    struct Grupo: Decodable { let id: String; let lastId: String; let divisa: String; let lastAmount: Double; let nextPayment: String }
    struct Renombrado: Decodable { let nombre: String; let transacciones: [MovimientoFixture]; let esperado: [String] }
    struct Vigente: Decodable { let nombre: String; let inactivos: [String]; let reclamados: [String]; let esperado: [String] }
    let now: String
    let normalizacion: [TextoNormalizado]; let categorias: [Cat]; let transacciones: [MovimientoFixture]
    let gruposEsperados: [Grupo]; let vigentes: [Vigente]; let renombrados: [Renombrado]
}

@Suite("Anuales detectados")
struct AnualesDetectadosTests {
    let cal = Fixtures.calendarioMX

    @Test("fixture compartido anuales.json")
    func fixture() throws {
        let f = try Fixtures.cargar("anuales", como: FixtureAnuales.self)
        for n in f.normalizacion { #expect(AnualesDetectados.normalizar(n.texto) == n.esperado, "\(n.texto)") }
        let grupos = AnualesDetectados.grupos(
            categorias: f.categorias.map { Categoria(id: $0.id, categoria: $0.categoria, subcategoria: $0.subcategoria, tipo: $0.tipo, frecuenciaSeguimiento: $0.frecuencia_seguimiento) },
            movimientos: f.transacciones.map(\.transaccion), calendario: cal)
        #expect(grupos.map(\.id) == f.gruposEsperados.map(\.id))
        for (g, e) in zip(grupos, f.gruposEsperados) {
            #expect(g.lastId == e.lastId && g.divisa == e.divisa && g.monto == e.lastAmount && Fechas.isoLocal(g.proximo, calendario: cal) == e.nextPayment, "\(e.id)")
        }
        let categorias = f.categorias.map { Categoria(id: $0.id, categoria: $0.categoria, subcategoria: $0.subcategoria, tipo: $0.tipo, frecuenciaSeguimiento: $0.frecuencia_seguimiento) }
        let now = try #require(Fechas.horaLocal(f.now, calendario: cal))
        for v in f.vigentes {
            #expect(AnualesDetectados.vigentes(grupos, inactivos: Set(v.inactivos), reclamados: Set(v.reclamados), now: now, calendario: cal).map(\.id) == v.esperado, "\(v.nombre)")
        }
        for r in f.renombrados {
            let g = AnualesDetectados.grupos(categorias: categorias, movimientos: r.transacciones.map(\.transaccion), calendario: cal)
            #expect(AnualesDetectados.vigentes(g, inactivos: [], reclamados: [], now: now, calendario: cal).map(\.id) == r.esperado, "\(r.nombre)")
        }
    }
}
