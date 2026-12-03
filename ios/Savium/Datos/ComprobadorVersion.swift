import Foundation
import Observation
import SaviumCore

/// Consulta a la App Store la versión publicada al abrir y al volver a la app. Si es más nueva que la instalada,
/// `obligatoria` tapa toda la app con la pantalla de actualizar. Sin red o si Apple no responde, deja pasar:
/// un fallo de la consulta nunca debe dejar a nadie fuera de sus datos. En modo señuelo no toca la red.
@MainActor @Observable
final class ComprobadorVersion {
    static let compartido = ComprobadorVersion()

    private(set) var obligatoria = false
    private(set) var publicada: String?
    /// Ficha de Savium Finance en la App Store (id 6820799492).
    private(set) var url = URL(string: "itms-apps://apps.apple.com/app/id6820799492")!
    private var ultima: Date?

    let instalada = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""

    func comprobar(forzar: Bool = false) async {
        guard !ModoSenuelo.activo else { return }
        // Como mucho una consulta cada 10 minutos, salvo que ya esté bloqueada (para soltarla en cuanto actualice).
        if !forzar, !obligatoria, let ultima, Date.now.timeIntervalSince(ultima) < 600 { return }
        ultima = .now
        var c = URLComponents(string: "https://itunes.apple.com/lookup")!
        c.queryItems = [.init(name: "bundleId", value: Bundle.main.bundleIdentifier ?? "com.manoloto.savium"),
                        .init(name: "country", value: "mx")]
        var peticion = URLRequest(url: c.url!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        peticion.setValue("no-cache", forHTTPHeaderField: "Cache-Control")
        guard let (datos, respuesta) = try? await URLSession.shared.data(for: peticion),
              (respuesta as? HTTPURLResponse)?.statusCode == 200,
              let p = Actualizacion.leer(datos) else { return }
        publicada = p.version
        obligatoria = Actualizacion.obligatoria(instalada: instalada, publicada: p.version)
    }
}
