import Foundation
import Testing
@testable import SaviumCore

@Suite("Actualización obligatoria")
struct ActualizacionTests {
    @Test("compara por partes numéricas, no como texto")
    func comparar() {
        #expect(Actualizacion.comparar("2.10", "2.9") == .orderedDescending)
        #expect(Actualizacion.comparar("2.0", "2") == .orderedSame)
        #expect(Actualizacion.comparar("1.6", "2.0") == .orderedAscending)
        #expect(Actualizacion.comparar("2.0.1", "2.0") == .orderedDescending)
    }

    @Test("solo obliga si la publicada es mayor; la instalada más nueva (revisión de Apple, desarrollo) pasa")
    func obligatoria() {
        #expect(Actualizacion.obligatoria(instalada: "1.6", publicada: "2.0"))
        #expect(!Actualizacion.obligatoria(instalada: "2.0", publicada: "2.0"))
        #expect(!Actualizacion.obligatoria(instalada: "2.1", publicada: "2.0"))
        #expect(!Actualizacion.obligatoria(instalada: "2.0", publicada: ""))
        #expect(!Actualizacion.obligatoria(instalada: "", publicada: "2.0"))
    }

    @Test("lee el lookup de Apple; sin resultados no hay versión")
    func leer() throws {
        let ok = Data(#"{"resultCount":1,"results":[{"version":"1.6","trackViewUrl":"https://apps.apple.com/mx/app/x/id1"}]}"#.utf8)
        #expect(Actualizacion.leer(ok) == .init(version: "1.6", url: URL(string: "https://apps.apple.com/mx/app/x/id1")))
        #expect(Actualizacion.leer(Data(#"{"resultCount":0,"results":[]}"#.utf8)) == nil)
        #expect(Actualizacion.leer(Data("no es json".utf8)) == nil)
    }
}
