import Foundation

/// Respuesta de share_panel_v4 (con caída a v3): uso de Savium Share, sin nombres a propósito.
/// Mismos campos que PanelShare en src/pages/SaviumShare.tsx; los nombres siguen el JSON de la base.
/// Lo que la v3 no trae (plataformas, play) llega como nil.
public struct PanelShare: Decodable, Sendable {
    public struct Totales: Decodable, Sendable {
        public let grupos: Int
        public let personas: Int
        public let movimientos: Int
        public let tickets: Int
        public let activos_7d: Int
        public let activos_30d: Int
    }
    public struct Dispositivos: Decodable, Sendable { public let hoy: Int; public let media_7d: Double }
    public struct Hoy: Decodable, Sendable { public let movimientos: Int; public let grupos_nuevos: Int; public let grupos_activos: Int }
    public struct Dormidos: Decodable, Sendable { public let total: Int; public let sin_movimientos: Int }
    public struct Descargas: Decodable, Sendable {
        public struct Aperturas: Decodable, Sendable { public let hoy: Int; public let semana: Int; public let total: Int }
        public struct Tienda: Decodable, Sendable { public let ultimo_dia: String?; public let ultimo: Int; public let semana: Int; public let total: Int }
        public let aperturas: Aperturas
        public let tienda: Tienda
    }
    public struct PorPlataforma<T: Decodable & Sendable>: Decodable, Sendable { public let ios: T; public let android: T }
    public struct Instalaciones: Decodable, Sendable {
        public let hoy: Int; public let semana: Int; public let total: Int; public let vistas_30d: Int; public let sin_grupos: Int
    }
    public struct Plataformas: Decodable, Sendable {
        public let uso_hoy: PorPlataforma<Int>
        public let grupos: PorPlataforma<Int>
        public let en_grupos: PorPlataforma<Int>
        public let instalaciones: PorPlataforma<Instalaciones>
    }
    public struct Play: Decodable, Sendable {
        public let ultimo_dia: String?
        public let ultimo: Int
        public let semana: Int
        public let total: Int
        public let desinstalaciones: Int
        public let desinstalaciones_semana: Int
        public let activas: Int
        public let nota: Double?
        public let cierres_7d: Int
        public let anr_7d: Int
        public let resenas_sin_leer: Int
    }

    public let totales: Totales
    public let dispositivos: Dispositivos
    public let hoy: Hoy?
    public let grupos_dormidos: Dormidos?
    public let descargas: Descargas?
    public let comentarios_sin_leer: Int
    public let plataformas: Plataformas?
    public let play: Play?

    /// Descargas de las dos tiendas: App Store + Google Play (la web suma igual).
    public var descargasTotales: Int { (descargas?.tienda.total ?? 0) + (play?.total ?? 0) }
    public var descargasSemana: Int { (descargas?.tienda.semana ?? 0) + (play?.semana ?? 0) }
    /// Teléfonos que abrieron la app en 30 días y no están en ningún grupo (v4); nil con la v3.
    public var sinGrupos: Int? { plataformas.map { $0.instalaciones.ios.sin_grupos + $0.instalaciones.android.sin_grupos } }
}
