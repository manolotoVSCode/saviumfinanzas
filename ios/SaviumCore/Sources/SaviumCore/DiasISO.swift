import Foundation

/// Aritmética de días 'YYYY-MM-DD' sin zonas horarias (src/lib/finance/vencimientos/ocurrencias.ts).
enum DiasISO {
    static func partes(_ iso: String) -> (y: Int, m: Int, d: Int) {
        let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? (p[0], p[1], p[2]) : (1970, 1, 1)
    }

    /// Días desde 1970-01-01 (calendario gregoriano proléptico).
    static func numero(_ iso: String) -> Int {
        let (y0, m, d) = partes(iso)
        let y = m <= 2 ? y0 - 1 : y0
        let era = (y >= 0 ? y : y - 399) / 400
        let yoe = y - era * 400
        let doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1
        return era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468
    }

    static func iso(_ numero: Int) -> String {
        let z = numero + 719_468
        let era = (z >= 0 ? z : z - 146_096) / 146_097
        let doe = z - era * 146_097
        let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
        let mp = (5 * doy + 2) / 153
        let m = mp < 10 ? mp + 3 : mp - 9
        return String(format: "%04d-%02d-%02d", yoe + era * 400 + (m <= 2 ? 1 : 0), m, doy - (153 * mp + 2) / 5 + 1)
    }

    static func entre(_ a: String, _ b: String) -> Int { numero(b) - numero(a) }
    static func sumar(_ s: String, _ dias: Int) -> String { iso(numero(s) + dias) }

    /// Suma meses sin desbordar: 31-ene + 1 = 28/29-feb.
    static func sumarMeses(_ s: String, _ meses: Int) -> String {
        let (y, m, d) = partes(s)
        let total = y * 12 + (m - 1) + meses
        let ny = Int((Double(total) / 12).rounded(.down)), nm = total - ny * 12 + 1
        let siguiente = nm == 12 ? String(format: "%04d-01-01", ny + 1) : String(format: "%04d-%02d-01", ny, nm + 1)
        let ultimo = partes(iso(numero(siguiente) - 1)).d
        return String(format: "%04d-%02d-%02d", ny, nm, min(d, ultimo))
    }
}
