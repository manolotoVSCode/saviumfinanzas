import SwiftUI
import SaviumCore

// Lo esencial del panel de la web (Apps → Savium Share): descargas y uso.
// La misma función de la base; solo se piden los campos que se enseñan aquí.

/// Panel de las apps, en Ajustes. AjustesView solo lo enseña a Config.adminId.
struct PanelAppsView: View {
    private let repo = Repositorio(db: supabase)
    @State private var share: Result<PanelShare, Error>?

    var body: some View {
        List {
            switch share {
            case nil:
                Section("Savium Share") { ProgressView().frame(maxWidth: .infinity) }
            case .failure:
                Section("Savium Share") { Label("No se pudo cargar", systemImage: "exclamationmark.triangle").foregroundStyle(.secondary) }
            case let .success(s):
                Section {
                    if let h = s.hoy {
                        Fila("Movimientos hoy", h.movimientos)
                        Fila("Grupos nuevos hoy", h.grupos_nuevos, detalle: "\(Formato.cifra(h.grupos_activos)) con movimientos")
                    }
                    if let p = s.plataformas {
                        Fila("Teléfonos activos hoy", s.dispositivos.hoy,
                             detalle: "\(Formato.cifra(p.uso_hoy.ios)) iPhone · \(Formato.cifra(p.uso_hoy.android)) Android")
                    } else {
                        Fila("iPhone activos hoy", s.dispositivos.hoy)
                    }
                    Fila("Teléfonos activos, media 7 días", s.dispositivos.media_7d)
                    comentarios("Sugerencias sin leer", s.comentarios_sin_leer)
                    if let p = s.play { comentarios("Reseñas de Google Play sin leer", p.resenas_sin_leer) }
                } header: {
                    Text("Savium Share · hoy")
                }
                Section {
                    Fila("Total", s.descargasTotales, detalle: s.play == nil ? nil : "App Store \(Formato.cifra(s.descargas?.tienda.total ?? 0)) · Google Play \(Formato.cifra(s.play?.total ?? 0))")
                    Fila("Últimos 7 días", s.descargasSemana)
                    if let p = s.play {
                        Fila("Instalaciones activas en Android", p.activas)
                        Fila("Desinstalaciones en Android", p.desinstalaciones, detalle: "\(Formato.cifra(p.desinstalaciones_semana)) en 7 días")
                        if let nota = p.nota { Fila("Nota en Google Play", nota) }
                        if p.cierres_7d + p.anr_7d > 0 {
                            Fila("Cierres y bloqueos en Android, 7 días", p.cierres_7d + p.anr_7d)
                        }
                    }
                    if let d = s.descargas {
                        Fila("Primeras aperturas hoy", d.aperturas.hoy, detalle: s.plataformas.map {
                            "Total \(Formato.cifra($0.instalaciones.ios.total)) iPhone · \(Formato.cifra($0.instalaciones.android.total)) Android"
                        })
                    }
                } header: {
                    Text("Descargas")
                } footer: {
                    Text(retrasos(s))
                }
                Section {
                    Fila("Grupos activos 7 días", s.totales.activos_7d, de: s.totales.grupos)
                    if let d = s.grupos_dormidos {
                        Fila("Grupos dormidos", d.total, detalle: "\(Formato.cifra(d.sin_movimientos)) nunca usados")
                    }
                    if let p = s.plataformas {
                        Fila("Grupos por plataforma", p.grupos.ios + p.grupos.android,
                             detalle: "\(Formato.cifra(p.grupos.ios)) iPhone · \(Formato.cifra(p.grupos.android)) Android")
                        if let sin = s.sinGrupos { Fila("Teléfonos sin grupos, 30 días", sin) }
                    }
                    Fila("Personas", s.totales.personas)
                    Fila("Movimientos", s.totales.movimientos)
                    Fila("Tickets", s.totales.tickets)
                } header: {
                    Text("Grupos")
                }
            }
        }
        .navigationTitle("Panel de las apps")
        .navigationBarTitleDisplayMode(.inline)
        .task { await cargar() }
        .refreshable { await cargar() }
    }

    private func cargar() async {
        do { share = .success(try await repo.panelShare()) } catch { share = .failure(error) }
    }

    @ViewBuilder
    private func comentarios(_ titulo: String, _ n: Int) -> some View {
        if n > 0 {
            LabeledContent(titulo) { Text("\(n)").foregroundStyle(.red).bold() }
        }
    }

    /// Las tiendas informan con retraso: App Store un día, Google Play dos o tres.
    private func retrasos(_ s: PanelShare) -> String {
        func dia(_ iso: String?) -> String? {
            iso.map { Fechas.diaLocal($0, calendario: .current)?.formatted(.dateTime.day().month().locale(Locale(identifier: "es_MX"))) ?? $0 }
        }
        var partes: [String] = []
        if let d = dia(s.descargas?.tienda.ultimo_dia) { partes.append("App Store hasta el \(d)") }
        if let p = s.play { partes.append(dia(p.ultimo_dia).map { "Google Play hasta el \($0)" } ?? "Google Play aún sin informes") }
        return partes.isEmpty ? "Las primeras aperturas son en tiempo real." : partes.joined(separator: " · ") + ". Las primeras aperturas son en tiempo real."
    }
}

private struct Fila: View {
    let titulo: String
    let valor: String
    var detalle: String?
    init(_ titulo: String, _ n: Int, de total: Int? = nil, detalle: String? = nil) {
        self.titulo = titulo
        valor = total.map { "\(Formato.cifra(n)) de \(Formato.cifra($0))" } ?? Formato.cifra(n)
        self.detalle = detalle
    }
    init(_ titulo: String, _ x: Double) {
        self.titulo = titulo
        valor = Formato.cifra(x, decimales: 0...1)
    }
    var body: some View {
        LabeledContent {
            Text(valor).monospacedDigit()
        } label: {
            Text(titulo)
            if let detalle { Text(detalle) }
        }
    }
}
