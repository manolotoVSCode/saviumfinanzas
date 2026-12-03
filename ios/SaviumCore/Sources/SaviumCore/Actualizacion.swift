import Foundation

/// Actualización obligatoria: si la App Store tiene una versión más nueva que la instalada, la app no deja pasar.
/// La versión publicada sale del lookup público de Apple (`itunes.apple.com/lookup?bundleId=…`).
public enum Actualizacion {
    public struct Publicada: Sendable, Equatable {
        public let version: String
        public let url: URL?
    }

    /// Compara versiones numéricas por partes («2.10» > «2.9», «2.0» == «2»). Lo que no es número cuenta como 0.
    public static func comparar(_ a: String, _ b: String) -> ComparisonResult {
        func partes(_ s: String) -> [Int] { s.split(separator: ".").map { Int($0.filter(\.isNumber)) ?? 0 } }
        let x = partes(a), y = partes(b)
        for i in 0..<max(x.count, y.count) {
            let p = i < x.count ? x[i] : 0, q = i < y.count ? y[i] : 0
            if p != q { return p < q ? .orderedAscending : .orderedDescending }
        }
        return .orderedSame
    }

    /// Solo obliga cuando la publicada es estrictamente mayor. Una versión vacía nunca bloquea.
    public static func obligatoria(instalada: String, publicada: String) -> Bool {
        guard !instalada.isEmpty, !publicada.isEmpty else { return false }
        return comparar(instalada, publicada) == .orderedAscending
    }

    /// Lee la respuesta del lookup. Sin resultados o con un formato raro devuelve nil (y entonces no se bloquea).
    public static func leer(_ datos: Data) -> Publicada? {
        guard let raiz = try? JSONSerialization.jsonObject(with: datos) as? [String: Any],
              let r = (raiz["results"] as? [[String: Any]])?.first,
              let version = r["version"] as? String, !version.isEmpty else { return nil }
        return Publicada(version: version, url: (r["trackViewUrl"] as? String).flatMap(URL.init(string:)))
    }
}
