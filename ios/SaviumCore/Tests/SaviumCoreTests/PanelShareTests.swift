import Foundation
import Testing
@testable import SaviumCore

/// Respuestas inventadas con la forma de share_panel_v3 y v4.
@Suite("Panel de Savium Share")
struct PanelShareTests {
    let base = #""totales":{"grupos":10,"grupos_borrados":1,"personas":30,"movimientos":200,"tickets":5,"activos_7d":4,"activos_30d":6},"dispositivos":{"hoy":7,"media_7d":5.5,"media_30d":4},"hoy":{"movimientos":3,"grupos_nuevos":1,"grupos_activos":2},"grupos_dormidos":{"total":2,"sin_movimientos":1},"descargas":{"aperturas":{"hoy":1,"semana":4,"total":40,"desde":"2026-10-01"},"tienda":{"ultimo_dia":"2026-12-03","ultimo":2,"semana":9,"total":50,"redescargas":3},"por_dia":[]},"comentarios_sin_leer":2"#

    @Test("v4: suma App Store y Google Play y separa iPhone y Android")
    func v4() throws {
        let json = "{" + base + #","plataformas":{"uso_hoy":{"ios":5,"android":2},"uso_por_dia":[],"grupos":{"ios":8,"android":2},"en_grupos":{"ios":20,"android":4},"instalaciones":{"ios":{"hoy":1,"semana":3,"total":30,"vistas_30d":12,"sin_grupos":3},"android":{"hoy":0,"semana":1,"total":10,"vistas_30d":6,"sin_grupos":2}}},"play":{"ultimo_dia":"2026-12-01","ultimo":1,"semana":4,"total":12,"desinstalaciones":3,"desinstalaciones_semana":1,"activas":9,"nota":4.5,"cierres_7d":0,"anr_7d":1,"por_dia":[],"paises":[],"resenas":[],"resenas_sin_leer":1}}"#
        let p = try JSONDecoder().decode(PanelShare.self, from: Data(json.utf8))
        #expect(p.descargasTotales == 62 && p.descargasSemana == 13)
        #expect(p.sinGrupos == 5)
        #expect(p.plataformas?.uso_hoy.android == 2 && p.play?.activas == 9 && p.play?.nota == 4.5)
    }

    @Test("v3: sin Android ni Google Play, solo App Store")
    func v3() throws {
        let p = try JSONDecoder().decode(PanelShare.self, from: Data(("{" + base + "}").utf8))
        #expect(p.play == nil && p.plataformas == nil && p.sinGrupos == nil)
        #expect(p.descargasTotales == 50 && p.descargasSemana == 9)
    }
}
