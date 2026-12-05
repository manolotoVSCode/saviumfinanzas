import Foundation
import Supabase
import SaviumCore

/// Documentos de la familia: tablas `personas` y `documentos` y el bucket privado `documentos`
/// (carpeta `<user_id>/<documento_id>/`). Las RLS solo dejan al titular; la lectora no ve nada.
extension Repositorio {
    static let bucketDocumentos = "documentos"

    func personas() async throws -> [Persona] {
        try await db.from("personas").select("id, nombre, parentesco, nacimiento, tipo_sangre, orden")
            .order("orden").order("created_at").execute().value
    }

    func documentos() async throws -> [Documento] {
        try await db.from("documentos").select("id, persona_id, tipo, nombre, numero, pais, emitido, vence, datos, notas, archivos, fijado")
            .order("created_at").execute().value
    }

    func archivoDocumento(_ ruta: String) async throws -> Data {
        try await db.storage.from(Self.bucketDocumentos).download(path: ruta)
    }

    /// Sube las fotos escaneadas y deja el documento con ellas (sustituyendo o añadiendo a las que tenía).
    /// Como la web: sube primero, guarda la fila y luego borra los archivos que se quitaron;
    /// si la fila falla, borra lo que acaba de subir.
    func guardarFotos(_ jpegs: [Data], en doc: Documento, usuario: String, sustituir: Bool) async throws -> [String] {
        let carpeta = Self.bucketDocumentos
        var subidas: [String] = []
        do {
            for jpeg in jpegs {
                let ruta = "\(usuario)/\(doc.id)/\(UUID().uuidString.lowercased()).jpg"
                _ = try await db.storage.from(carpeta).upload(ruta, data: jpeg, options: FileOptions(contentType: "image/jpeg", upsert: false))
                subidas.append(ruta)
            }
            let rutas = sustituir ? subidas : doc.archivos + subidas
            struct Cambio: Encodable { let archivos: [String] }
            try await db.from("documentos").update(Cambio(archivos: rutas), returning: .minimal).eq("id", value: doc.id).execute()
            if sustituir && !doc.archivos.isEmpty {
                _ = try? await db.storage.from(carpeta).remove(paths: doc.archivos)
            }
            return rutas
        } catch {
            if !subidas.isEmpty { _ = try? await db.storage.from(carpeta).remove(paths: subidas) }
            throw error
        }
    }
}
