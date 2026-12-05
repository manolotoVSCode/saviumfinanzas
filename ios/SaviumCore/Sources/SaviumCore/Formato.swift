import Foundation

/// Números en la app.
/// Lectura: siempre como la web (en-US): miles con coma y decimales con punto, sea cual sea el idioma del iPhone.
/// Escritura: sin separador de miles; el decimal puede ser coma o punto (el teclado decimal de iOS pone el del idioma).
public enum Formato {
    /// Formato de lectura de toda la app.
    public static let locale = Locale(identifier: "en_US")

    private static let formateador: NumberFormatter = {
        let f = NumberFormatter()
        f.locale = locale
        f.numberStyle = .decimal
        f.minimumFractionDigits = 2
        f.maximumFractionDigits = 2
        return f
    }()

    /// Igual que formatNumber de la web (Intl en-US, 2 decimales).
    public static func numero(_ v: Double) -> String { formateador.string(from: NSNumber(value: v)) ?? String(format: "%.2f", v) }

    /// "1,234.56 MXN": siempre con el código de divisa, como la versión móvil web.
    public static func importe(_ v: Double, _ divisa: String) -> String { "\(numero(v)) \(divisa)" }

    /// Cifras resumen (patrimonio, totales): sin centavos, como el Dashboard de la web desde la 11.2 (medios hacia fuera, como Intl).
    public static func importeRedondo(_ v: Double, _ divisa: String) -> String {
        "\(v.formatted(.number.precision(.fractionLength(0)).rounded(rule: .toNearestOrAwayFromZero).locale(locale))) \(divisa)"
    }

    /// Cifra que no es un importe (conteos, medias): miles con coma, decimal con punto.
    public static func cifra(_ v: Double, decimales: ClosedRange<Int> = 0...0) -> String {
        v.formatted(.number.precision(.fractionLength(decimales)).locale(locale))
    }
    public static func cifra(_ n: Int) -> String { n.formatted(.number.locale(locale)) }

    /// 0.256 → "26%".
    public static func porcentaje(_ v: Double, decimales: Int = 0) -> String {
        v.formatted(.percent.precision(.fractionLength(decimales)).locale(locale))
    }

    private static let separadores: Set<Character> = [",", "."]

    /// Importe escrito por el usuario: cifras y, como mucho, un separador decimal (coma o punto) con hasta dos decimales.
    /// No admite separador de miles: "1.234" o "1,234.50" son ambiguos y devuelven nil en vez de adivinar.
    /// También nil si está vacío, no es un número o es negativo.
    public static func parsearImporte(_ texto: String) -> Double? {
        let s = texto.trimmingCharacters(in: .whitespaces)
        guard !s.isEmpty, s.allSatisfy({ $0.isASCII && ($0.isNumber || separadores.contains($0)) }) else { return nil }
        let partes = s.split(omittingEmptySubsequences: false, whereSeparator: { separadores.contains($0) })
        guard partes.count <= 2, partes.contains(where: { !$0.isEmpty }) else { return nil }
        if partes.count == 2, partes[1].count > 2 { return nil }
        guard let v = Double(partes.joined(separator: ".")), v.isFinite else { return nil }
        return v
    }

    /// Búsqueda: además de lo que se escribe, vale el importe tal como lo muestra la app ("1,234.50").
    public static func parsearBusqueda(_ texto: String) -> Double? {
        let s = texto.trimmingCharacters(in: .whitespaces)
        if let v = parsearImporte(s) { return v }
        guard s.range(of: #"^\d{1,3}(,\d{3})+(\.\d{1,2})?$"#, options: .regularExpression) != nil else { return nil }
        return Double(s.replacingOccurrences(of: ",", with: ""))
    }

    /// Limpia el campo de importe mientras se escribe: quita lo que no son cifras, deja un solo separador decimal
    /// (coma o punto, el que se haya escrito) y como mucho dos decimales.
    /// Si se pega un número con miles ("1,234.50"), el último separador es el decimal y los demás se quitan.
    public static func limpiarEntrada(_ texto: String) -> String {
        var s = texto.filter { $0.isASCII && ($0.isNumber || separadores.contains($0)) }
        // Un segundo separador tecleado al final no cuenta.
        while s.filter({ separadores.contains($0) }).count > 1, let u = s.last, separadores.contains(u) { s.removeLast() }
        guard let ultimo = s.lastIndex(where: { separadores.contains($0) }) else { return s }
        let entera = s[..<ultimo].filter(\.isNumber)
        let decimales = s[s.index(after: ultimo)...].prefix(2)
        return entera + String(s[ultimo]) + decimales
    }
}
