import Foundation

/// Lo que ven los widgets: conceptos y fechas, nunca importes (se ven con el iPhone bloqueado).
/// La app lo escribe tras cada carga real del titular y lo borra al cerrar sesión, en señuelo y para la lectora.
struct InstantaneaWidget: Codable, Sendable {
    struct Proximo: Codable, Sendable, Hashable, Identifiable {
        var id: String
        let concepto: String
        let fecha: Date
        /// Símbolo SF según el tipo (suscripción, vencimiento…).
        let icono: String
    }
    let actualizado: Date
    let proximos: [Proximo]
    /// Vencimientos vencidos o por confirmar.
    let atencion: Int

    static let grupo = "group.com.manoloto.savium"
    private static var archivo: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: grupo)?.appendingPathComponent("widget.json")
    }

    static func leer() -> InstantaneaWidget? {
        guard let url = archivo, let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(InstantaneaWidget.self, from: data)
    }

    func guardar() {
        guard let url = Self.archivo, let data = try? JSONEncoder().encode(self) else { return }
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    static func borrar() {
        guard let url = archivo else { return }
        try? FileManager.default.removeItem(at: url)
    }
}
