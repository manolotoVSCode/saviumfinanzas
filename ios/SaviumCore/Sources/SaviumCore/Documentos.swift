import Foundation

/// Documentos de la familia (mismo modelo que src/lib/documentos de la web). Solo el titular los ve:
/// las RLS no dan lectura a lectoras y la app nunca los enseña en el señuelo.

public struct Persona: Codable, Sendable, Identifiable, Hashable {
    public let id: String
    public let nombre: String
    public let parentesco: String
    public let nacimiento: String?
    public let tipoSangre: String?
    public let orden: Int
    enum CodingKeys: String, CodingKey { case id, nombre, parentesco, nacimiento, orden; case tipoSangre = "tipo_sangre" }
    public init(id: String, nombre: String, parentesco: String = "otro", nacimiento: String? = nil, tipoSangre: String? = nil, orden: Int = 0) {
        self.id = id; self.nombre = nombre; self.parentesco = parentesco; self.nacimiento = nacimiento; self.tipoSangre = tipoSangre; self.orden = orden
    }
    /// Primer nombre, para pestañas y títulos cortos.
    public var nombreCorto: String { nombre.split(separator: " ").first.map(String.init) ?? nombre }
    public var iniciales: String {
        nombre.split(separator: " ").prefix(2).compactMap { $0.first.map { String($0).uppercased() } }.joined()
    }
}

public struct DatoExtra: Codable, Sendable, Hashable {
    public let etiqueta: String
    public let valor: String
    public init(etiqueta: String, valor: String) { self.etiqueta = etiqueta; self.valor = valor }
}

public struct Documento: Codable, Sendable, Identifiable, Hashable {
    public let id: String
    public let personaId: String
    public let tipo: TipoDocumento
    public let nombre: String?
    public let numero: String?
    public let pais: String?
    public let emitido: String?
    public let vence: String?
    public let datos: [DatoExtra]
    public let notas: String?
    /// Rutas en el bucket `documentos`, en orden (frente, reverso, páginas o un PDF completo).
    public let archivos: [String]
    public let fijado: Bool
    enum CodingKeys: String, CodingKey {
        case id, tipo, nombre, numero, pais, emitido, vence, datos, notas, archivos, fijado
        case personaId = "persona_id"
    }
    public init(id: String, personaId: String, tipo: TipoDocumento, nombre: String? = nil, numero: String? = nil, pais: String? = nil,
                emitido: String? = nil, vence: String? = nil, datos: [DatoExtra] = [], notas: String? = nil, archivos: [String] = [], fijado: Bool = false) {
        self.id = id; self.personaId = personaId; self.tipo = tipo; self.nombre = nombre; self.numero = numero; self.pais = pais
        self.emitido = emitido; self.vence = vence; self.datos = datos; self.notas = notas; self.archivos = archivos; self.fijado = fijado
    }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        personaId = try c.decode(String.self, forKey: .personaId)
        tipo = try c.decode(TipoDocumento.self, forKey: .tipo)
        nombre = try c.decodeIfPresent(String.self, forKey: .nombre)
        numero = try c.decodeIfPresent(String.self, forKey: .numero)
        pais = try c.decodeIfPresent(String.self, forKey: .pais)
        emitido = try c.decodeIfPresent(String.self, forKey: .emitido)
        vence = try c.decodeIfPresent(String.self, forKey: .vence)
        datos = try c.decodeIfPresent([DatoExtra].self, forKey: .datos) ?? []
        notas = try c.decodeIfPresent(String.self, forKey: .notas)
        archivos = try c.decodeIfPresent([String].self, forKey: .archivos) ?? []
        fijado = try c.decodeIfPresent(Bool.self, forKey: .fijado) ?? false
    }

    public var info: InfoTipo { tipo.info }
    /// Nombre a mostrar: el propio si lo tiene, si no el del tipo.
    public var titulo: String {
        if let n = nombre?.trimmingCharacters(in: .whitespaces), !n.isEmpty { return n }
        return info.titulo
    }
    public var numeroLimpio: String? {
        guard let n = numero?.trimmingCharacters(in: .whitespacesAndNewlines), !n.isEmpty else { return nil }
        return n
    }
    public var tienePDF: Bool { archivos.contains { $0.lowercased().hasSuffix(".pdf") } }
}

public struct InfoTipo: Sendable {
    public let titulo: String
    /// Cómo se llama el número principal en ese documento.
    public let numero: String
    /// Días antes de vencer en que empieza a avisar.
    public let avisoDias: Int
}

public enum CategoriaDocumento: String, CaseIterable, Sendable {
    case identidad, viaje, oficial, salud, banca, otro
    public var titulo: String {
        switch self {
        case .identidad: "Identidad"
        case .viaje: "Viajes"
        case .oficial: "Números oficiales"
        case .salud: "Salud"
        case .banca: "Cuentas bancarias"
        case .otro: "Otros"
        }
    }
}

public enum TipoDocumento: String, Codable, Sendable, CaseIterable {
    case pasaporte, visa, esta, eta, global_entry, ine, licencia, curp, rfc, nss
    case dni, nie, nuss, tarjeta_sanitaria, cuenta_bancaria
    case acta_nacimiento, residencia, seguro_medico, cartilla_vacunacion, cedula_profesional
    case viajero_frecuente, otro

    /// Un tipo que la web añada después no rompe la lista: se lee como «Otro».
    public init(from decoder: Decoder) throws {
        self = TipoDocumento(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .otro
    }

    public var info: InfoTipo {
        switch self {
        case .pasaporte: .init(titulo: "Pasaporte", numero: "Número de pasaporte", avisoDias: 270)
        case .visa: .init(titulo: "Visa", numero: "Número de visa", avisoDias: 180)
        case .esta: .init(titulo: "ESTA (Estados Unidos)", numero: "Número de solicitud", avisoDias: 90)
        case .eta: .init(titulo: "eTA (Canadá)", numero: "Número de solicitud", avisoDias: 90)
        case .global_entry: .init(titulo: "Global Entry / TSA PreCheck", numero: "Known Traveler Number (KTN)", avisoDias: 180)
        case .ine: .init(titulo: "INE", numero: "Clave de elector", avisoDias: 120)
        case .licencia: .init(titulo: "Licencia de conducir", numero: "Número de licencia", avisoDias: 60)
        case .curp: .init(titulo: "CURP", numero: "CURP", avisoDias: 0)
        case .rfc: .init(titulo: "RFC / Constancia fiscal", numero: "RFC", avisoDias: 0)
        case .nss: .init(titulo: "Seguridad Social (México)", numero: "NSS", avisoDias: 0)
        case .dni: .init(titulo: "DNI (España)", numero: "Número de DNI", avisoDias: 120)
        case .nie: .init(titulo: "NIE / TIE (España)", numero: "NIE", avisoDias: 120)
        case .nuss: .init(titulo: "Seguridad Social (España)", numero: "Número de afiliación (NUSS)", avisoDias: 0)
        case .cuenta_bancaria: .init(titulo: "Cuenta bancaria", numero: "Número de cuenta", avisoDias: 0)
        case .tarjeta_sanitaria: .init(titulo: "Tarjeta sanitaria", numero: "Código (CIP)", avisoDias: 60)
        case .acta_nacimiento: .init(titulo: "Acta de nacimiento", numero: "Identificador electrónico", avisoDias: 0)
        case .residencia: .init(titulo: "Tarjeta de residencia", numero: "Número de documento", avisoDias: 180)
        case .seguro_medico: .init(titulo: "Seguro médico", numero: "Número de póliza", avisoDias: 45)
        case .cartilla_vacunacion: .init(titulo: "Cartilla de vacunación", numero: "Folio", avisoDias: 0)
        case .cedula_profesional: .init(titulo: "Título / Cédula profesional", numero: "Número de cédula", avisoDias: 0)
        case .viajero_frecuente: .init(titulo: "Viajero frecuente", numero: "Número de socio", avisoDias: 0)
        case .otro: .init(titulo: "Otro", numero: "Número", avisoDias: 60)
        }
    }

    public var categoria: CategoriaDocumento {
        switch self {
        case .pasaporte, .dni, .ine, .nie, .residencia, .licencia, .acta_nacimiento: .identidad
        case .visa, .esta, .eta, .global_entry, .viajero_frecuente: .viaje
        case .curp, .rfc, .nss, .nuss, .cedula_profesional: .oficial
        case .seguro_medico, .tarjeta_sanitaria, .cartilla_vacunacion: .salud
        case .cuenta_bancaria: .banca
        case .otro: .otro
        }
    }
}

public enum Vigencia: Sendable, Equatable {
    case vencido, porVencer, vigente, sinFecha
}

public enum Documentos {
    private static let meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

    /// '2030-03-11' → '11 mar 2030'.
    public static func fechaCorta(_ iso: String) -> String {
        let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, (1...12).contains(p[1]) else { return iso }
        return "\(p[2]) \(meses[p[1] - 1]) \(p[0])"
    }

    public static func vigencia(_ d: Documento, now: Date, calendario: Calendar) -> Vigencia {
        guard let vence = d.vence else { return .sinFecha }
        let dias = Fechas.diasHasta(vence, now: now, calendario: calendario)
        if dias < 0 { return .vencido }
        return dias <= d.info.avisoDias ? .porVencer : .vigente
    }

    /// «vence en 3 meses», «venció hace 12 días», «vence hoy».
    public static func textoVigencia(_ vence: String, now: Date, calendario: Calendar) -> String {
        let dias = Fechas.diasHasta(vence, now: now, calendario: calendario)
        if dias == 0 { return "vence hoy" }
        let n = abs(dias)
        let cuanto = n < 45 ? "\(n) día\(n == 1 ? "" : "s")"
            : n < 730 ? "\(Int((Double(n) / 30.44).rounded())) meses"
            : "\(Int(Double(n) / 365.25)) años"
        return dias > 0 ? "vence en \(cuanto)" : "venció hace \(cuanto)"
    }

    /// Líneas de la nota de un documento: lo que acompaña al archivo al compartirlo.
    public static func lineasNota(_ d: Documento, persona: Persona?) -> [String] {
        var l = [d.titulo + (persona.map { " — \($0.nombre)" } ?? "")]
        if let n = d.numeroLimpio { l.append("\(d.info.numero): \(n)") }
        for x in d.datos {
            let e = x.etiqueta.trimmingCharacters(in: .whitespaces), v = x.valor.trimmingCharacters(in: .whitespaces)
            if !e.isEmpty && !v.isEmpty { l.append("\(e): \(v)") }
        }
        if let p = d.pais?.trimmingCharacters(in: .whitespaces), !p.isEmpty { l.append("País: \(p)") }
        // La fecha de nacimiento acompaña a identificaciones y viajes; nunca a una cuenta bancaria.
        if let n = persona?.nacimiento, llevaNacimiento(d) { l.append("Fecha de nacimiento: \(fechaCorta(n))") }
        // El tipo de sangre solo acompaña a los documentos de salud.
        if let s = persona?.tipoSangre, d.tipo.categoria == .salud { l.append("Tipo de sangre: \(s)") }
        if let e = d.emitido { l.append("Expedición: \(fechaCorta(e))") }
        if let v = d.vence { l.append("Vencimiento: \(fechaCorta(v))") }
        return l
    }

    private static func llevaNacimiento(_ d: Documento) -> Bool { [.identidad, .viaje].contains(d.tipo.categoria) }

    /// Nota de uno o varios documentos, igual que la web: varios van agrupados por persona, en el orden de la familia,
    /// con su nombre (y nacimiento o tipo de sangre si alguno de sus documentos los lleva) una sola vez arriba.
    public static func textoNota(_ docs: [Documento], personas: [Persona]) -> String {
        let porId = Dictionary(personas.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        if docs.count == 1 { return lineasNota(docs[0], persona: porId[docs[0].personaId]).joined(separator: "\n") }
        let orden = Dictionary(personas.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { a, _ in a })
        var ids: [String] = []
        for d in docs where !ids.contains(d.personaId) { ids.append(d.personaId) }
        ids.sort { (orden[$0] ?? 99) < (orden[$1] ?? 99) }
        return ids.map { id in
            let persona = porId[id]
            let suyos = docs.filter { $0.personaId == id }
            var cabecera = [persona?.nombre ?? "Sin persona"]
            if let n = persona?.nacimiento, suyos.contains(where: llevaNacimiento) { cabecera.append("Fecha de nacimiento: \(fechaCorta(n))") }
            if let s = persona?.tipoSangre, suyos.contains(where: { $0.tipo.categoria == .salud }) { cabecera.append("Tipo de sangre: \(s)") }
            let cuerpos = suyos.map { lineasNota($0, persona: nil).joined(separator: "\n") }
            return ([cabecera.joined(separator: "\n")] + cuerpos).joined(separator: "\n\n")
        }.joined(separator: "\n\n\n")
    }

    /// Minúsculas y sin acentos, para que «espana» encuentre «España».
    public static func normalizar(_ t: String) -> String {
        t.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "es")).lowercased()
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Países presentes, sin repetir (sin importar mayúsculas ni acentos), en orden alfabético.
    public static func paises(_ docs: [Documento]) -> [String] {
        var vistos: [String: String] = [:]
        for d in docs {
            guard let p = d.pais?.trimmingCharacters(in: .whitespaces), !p.isEmpty else { continue }
            if vistos[normalizar(p)] == nil { vistos[normalizar(p)] = p }
        }
        return vistos.values.sorted { $0.compare($1, locale: Locale(identifier: "es")) == .orderedAscending }
    }

    /// Cada palabra debe aparecer en el documento o en el nombre de su persona; el número se compara también
    /// sin espacios ni guiones. País nil = todos.
    public static func filtrar(_ docs: [Documento], personas: [Persona], texto: String, pais: String?) -> [Documento] {
        let nombre = Dictionary(personas.map { ($0.id, $0.nombre) }, uniquingKeysWith: { a, _ in a })
        let palabras = normalizar(texto).split(whereSeparator: \.isWhitespace).map(String.init)
        let paisN = pais.map(normalizar)
        return docs.filter { d in
            if let paisN, normalizar(d.pais ?? "") != paisN { return false }
            if palabras.isEmpty { return true }
            let campos = [nombre[d.personaId] ?? "", d.titulo, d.info.titulo, d.numero ?? "", d.pais ?? "", d.notas ?? ""]
                + d.datos.flatMap { [$0.etiqueta, $0.valor] }
            let pajar = normalizar(campos.joined(separator: " "))
            let compacto = pajar.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "-", with: "")
            return palabras.allSatisfy { pajar.contains($0) || compacto.contains($0.replacingOccurrences(of: "-", with: "")) }
        }
    }

    /// Grupos por categoría en el orden de la web; dentro, los fijados primero y luego como vienen.
    public static func porCategoria(_ docs: [Documento]) -> [(categoria: CategoriaDocumento, documentos: [Documento])] {
        CategoriaDocumento.allCases.compactMap { c in
            let suyos = docs.filter { $0.tipo.categoria == c }
            guard !suyos.isEmpty else { return nil }
            return (c, suyos.filter(\.fijado) + suyos.filter { !$0.fijado })
        }
    }
}
