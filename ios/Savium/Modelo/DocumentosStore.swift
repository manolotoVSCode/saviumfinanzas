import Foundation
import Observation
import SaviumCore

/// Documentos de la familia. Se cargan al abrir la pantalla (no al arrancar la app) y los archivos
/// se guardan solo en memoria mientras la pantalla está abierta: nada de pasaportes en el disco del iPhone.
@MainActor @Observable
final class DocumentosStore {
    let repo = Repositorio(db: supabase)
    private(set) var personas: [Persona] = []
    private(set) var documentos: [Documento] = []
    private(set) var cargado = false
    var error: String?
    private var archivos: [String: Data] = [:]

    func cargar() async {
        do {
            async let p = repo.personas()
            async let d = repo.documentos()
            (personas, documentos) = try await (p, d)
            cargado = true
            error = nil
        } catch {
            self.error = "No se pudieron cargar los documentos. Revisa la conexión."
        }
    }

    func persona(_ id: String) -> Persona? { personas.first { $0.id == id } }

    /// Documentos en el orden de la familia (y dentro, como los dio de alta), como la web.
    var ordenados: [Documento] {
        let orden = Dictionary(personas.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { a, _ in a })
        return documentos.enumerated().sorted {
            let (a, b) = (orden[$0.element.personaId] ?? 99, orden[$1.element.personaId] ?? 99)
            return a != b ? a < b : $0.offset < $1.offset
        }.map(\.element)
    }

    func archivo(_ ruta: String) async throws -> Data {
        if let d = archivos[ruta] { return d }
        let d = try await repo.archivoDocumento(ruta)
        archivos[ruta] = d
        return d
    }

    func guardarFotos(_ jpegs: [Data], en doc: Documento, usuario: String, sustituir: Bool) async throws {
        let rutas = try await repo.guardarFotos(jpegs, en: doc, usuario: usuario, sustituir: sustituir)
        guard let i = documentos.firstIndex(where: { $0.id == doc.id }) else { return }
        let d = documentos[i]
        documentos[i] = Documento(id: d.id, personaId: d.personaId, tipo: d.tipo, nombre: d.nombre, numero: d.numero, pais: d.pais,
                                  emitido: d.emitido, vence: d.vence, datos: d.datos, notas: d.notas, archivos: rutas, fijado: d.fijado)
    }

    /// Al salir de la pantalla: fuera los archivos de memoria.
    func olvidarArchivos() { archivos.removeAll() }
}
