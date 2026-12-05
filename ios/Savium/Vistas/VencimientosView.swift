import SwiftUI
import SaviumCore

/// Vencimientos «Por fecha» como en la web (presentacion.ts): solo consulta. Crear, confirmar y marcar hecho siguen en la web.
struct VencimientosView: View {
    @Environment(DatosStore.self) private var datos
    @Environment(AppModel.self) private var app
    @State private var verTodo = false
    @State private var detalle: VencimientosPresentacion.Fila?

    private static let mx = Locale(identifier: "es_MX")

    var body: some View {
        let filas = datos.filasVencimientos()
        let visibles = filas.filter { verTodo || !$0.apagada }
        let atencion = visibles.filter { [.vencido, .porConfirmar, .pendienteImportar].contains($0.estado) }
        let siguientes = visibles.filter { !atencion.map(\.id).contains($0.id) }
        let total = datos.totalAnualVencimientos(app)
        List {
            AvisoEstado()
            Section {
                Linea(titulo: "Pagos al año", valor: total.pagos, divisa: app.divisa.rawValue, destacado: true)
                if total.mantenimiento > 0 {
                    Linea(titulo: "Mantenimiento al año", valor: total.mantenimiento, divisa: app.divisa.rawValue)
                }
            } footer: {
                Text("Estimado con el último importe de cada uno. Los pagos únicos no cuentan.")
            }
            if !atencion.isEmpty {
                Section("Requiere atención") { ForEach(atencion) { fila($0) } }
            }
            ForEach(porMes(siguientes), id: \.mes) { grupo in
                Section(grupo.mes) { ForEach(grupo.filas) { fila($0) } }
            }
            Section {
                Toggle("Ver cubiertos e inactivos", isOn: $verTodo.animation())
            } footer: {
                Text("Se crean y se confirman en la web. Pagos y cobros se cierran solos al importar sus movimientos; documentos y mantenimientos se marcan como hechos en la web.")
            }
        }
        .overlay {
            if filas.isEmpty {
                ContentUnavailableView("Sin vencimientos", systemImage: "calendar.badge.checkmark",
                                       description: Text("Los vencimientos y los pagos anuales detectados aparecerán aquí."))
            }
        }
        .navigationTitle("Vencimientos")
        .refreshable { await datos.cargar(app: app) }
        .sheet(item: $detalle) { DetalleVencimientoView(fila: $0) }
    }

    private func porMes(_ filas: [VencimientosPresentacion.Fila]) -> [(mes: String, filas: [VencimientosPresentacion.Fila])] {
        var orden: [String] = []
        var grupos: [String: [VencimientosPresentacion.Fila]] = [:]
        for f in filas {
            let d = Fechas.diaLocal(f.fecha, calendario: .current) ?? .now
            let crudo = d.formatted(.dateTime.month(.wide).year().locale(Self.mx)); let mes = crudo.prefix(1).uppercased() + crudo.dropFirst()
            if grupos[mes] == nil { orden.append(mes) }
            grupos[mes, default: []].append(f)
        }
        return orden.map { ($0, grupos[$0]!) }
    }

    private func fila(_ f: VencimientosPresentacion.Fila) -> some View {
        Button { detalle = f } label: { FilaVencimiento(fila: f) }
            .buttonStyle(.plain)
    }
}

struct FilaVencimiento: View {
    let fila: VencimientosPresentacion.Fila

    var body: some View {
        let f = fila
        let dias = Fechas.diasHasta(f.fecha, now: .now, calendario: .current)
        FilaImporte {
            if let i = f.importe {
                VStack(alignment: .trailing, spacing: 2) {
                    Importe(valor: i, divisa: f.divisa, color: f.apagada ? .secondary : nil)
                    if !f.firme { Text("estimado").font(.caption2).foregroundStyle(.secondary) }
                }
            } else {
                Text("Sin importe").font(.subheadline).foregroundStyle(.secondary)
            }
        } label: {
            HStack(spacing: 12) {
                Image(systemName: VencimientoEstilo.icono(f)).font(.title3).foregroundStyle(VencimientoEstilo.color(f.estado))
                    .frame(width: 28)
                VStack(alignment: .leading, spacing: 2) {
                    Text(f.concepto).foregroundStyle(f.apagada ? .secondary : .primary).lineLimit(2)
                    Text(VencimientoEstilo.subtitulo(f, dias: dias)).font(.caption).foregroundStyle(VencimientoEstilo.color(f.estado))
                }
            }
        }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}

enum VencimientoEstilo {
    private static let mx = Locale(identifier: "es_MX")

    static func color(_ e: VencimientosPresentacion.Estado) -> Color {
        switch e {
        case .vencido: .red
        case .porConfirmar: .orange
        case .pendienteImportar: .yellow
        case .proximo: .secondary
        case .cubierto: .green
        case .sinConfirmar, .inactivo: .secondary
        }
    }

    static func icono(_ f: VencimientosPresentacion.Fila) -> String {
        if f.estado == .cubierto { return "checkmark.circle.fill" }
        if f.grupo != nil { return "sparkle.magnifyingglass" }
        switch f.vencimiento?.tipo {
        case "seguro": return "shield.lefthalf.filled"
        case "tenencia", "verificacion", "circulacion": return "car.fill"
        case "predial": return "house.fill"
        case "contrato", "renta": return "doc.text.fill"
        case "licencia", "pasaporte", "visa": return "person.text.rectangle.fill"
        case "garantia": return "checkmark.seal.fill"
        case "mantenimiento": return "wrench.and.screwdriver.fill"
        default: return f.vencimiento?.clase == "mantenimiento" ? "wrench.and.screwdriver.fill" : "calendar"
        }
    }

    static func cuando(_ dias: Int) -> String {
        switch dias {
        case 0: "hoy"
        case 1: "mañana"
        case -1: "ayer"
        case ..<0: "hace \(-dias) días"
        default: "en \(dias) días"
        }
    }

    /// Último día del mes anterior: hasta ahí llegan los movimientos importados (finMesAnterior de la web).
    static func corte(now: Date = .now) -> String {
        let cal = Calendar.current
        let inicioMes = cal.date(from: cal.dateComponents([.year, .month], from: now)) ?? now
        let fin = cal.date(byAdding: .day, value: -1, to: inicioMes) ?? now
        return fin.formatted(.dateTime.day().month(.abbreviated).year().locale(mx))
    }

    static func subtitulo(_ f: VencimientosPresentacion.Fila, dias: Int) -> String {
        let fecha = (Fechas.diaLocal(f.fecha, calendario: .current) ?? .now).formatted(.dateTime.day().month().locale(mx))
        var partes = [f.etiqueta, fecha]
        if !f.apagada { partes.append(cuando(dias)) }
        return partes.joined(separator: " · ")
    }
}

/// Detalle de un vencimiento: datos, historial y enlace al portal. Solo consulta.
struct DetalleVencimientoView: View {
    @Environment(DatosStore.self) private var datos
    @Environment(\.dismiss) private var cerrar
    let fila: VencimientosPresentacion.Fila
    private static let mx = Locale(identifier: "es_MX")

    var body: some View {
        let f = fila
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        Label(f.etiqueta, systemImage: VencimientoEstilo.icono(f)).font(.subheadline.weight(.semibold))
                            .foregroundStyle(VencimientoEstilo.color(f.estado))
                        if let nota = f.nota(corte: VencimientoEstilo.corte()) {
                            Text(nota).font(.footnote).foregroundStyle(.secondary)
                        }
                        if let i = f.importe {
                            Importe(valor: i, divisa: f.divisa, estilo: .largeTitle.weight(.semibold))
                            Text(f.firme ? "Importe confirmado" : "Importe estimado con el último pago").font(.footnote).foregroundStyle(.secondary)
                        }
                    }
                    .padding(.vertical, 4)
                    LabeledContent("Fecha", value: dia(f.fecha, largo: true))
                    if let v = f.vencimiento {
                        LabeledContent("Tipo", value: Self.clase[v.clase] ?? v.clase.capitalized)
                        if let m = v.cadaMeses { LabeledContent("Se repite", value: m == 12 ? "Cada año" : m == 1 ? "Cada mes" : "Cada \(m) meses") }
                        if let km = v.cadaKm { LabeledContent("O cada", value: "\(Formato.cifra(km)) km") }
                        if let p = v.proveedor, !p.isEmpty { LabeledContent("Proveedor", value: p) }
                        if let pp = v.prontoPago, v.prontoPagoDe == ocurrencia(f) {
                            LabeledContent("Pronto pago hasta", value: dia(pp, largo: false))
                        }
                        if let a = v.avisos, !a.isEmpty {
                            LabeledContent("Avisos", value: a.sorted(by: >).map { "\($0)" }.joined(separator: ", ") + " días antes")
                        }
                    } else if let g = f.grupo {
                        LabeledContent("Categoría", value: "\(g.categoria.categoria) · \(g.categoria.subcategoria)")
                        Text("Detectado en tus movimientos: se espera un año después del último pago.").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if let enlace = f.vencimiento?.enlace, let url = URL(string: enlace), url.scheme == "https" {
                    Section { Link(destination: url) { Label("Ir al portal", systemImage: "arrow.up.right.square") } }
                }
                if !f.historial.isEmpty {
                    Section("Historial") {
                        ForEach(f.historial, id: \.self) { h in
                            let t = h.movimientoId.flatMap { datos.movimientoCargado($0) }
                            FilaImporte {
                                if let i = h.importe { Importe(valor: i, divisa: f.divisa) }
                            } label: {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(dia(t?.fecha ?? h.fecha, largo: false))
                                    let nota = t?.comentario ?? h.comentario ?? (f.grupo == nil ? "Marcado a mano en la web" : nil)
                                    if let nota, !nota.isEmpty { Text(nota).font(.caption).foregroundStyle(.secondary).lineLimit(2) }
                                }
                            }
                        }
                    }
                }
                Section {
                    Text("Confirmar, marcar como hecho o editar se hace en la web.").font(.footnote).foregroundStyle(.secondary)
                }
            }
            .navigationTitle(f.concepto)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Listo") { cerrar() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private static let clase = ["pago": "Pago", "documento": "Documento", "mantenimiento": "Mantenimiento", "cobro": "Cobro"]

    private func ocurrencia(_ f: VencimientosPresentacion.Fila) -> String? {
        f.id.split(separator: ":").last.map(String.init)
    }

    private func dia(_ iso: String, largo: Bool) -> String {
        let d = Fechas.diaLocal(String(iso.prefix(10)), calendario: .current) ?? .now
        return largo ? d.formatted(.dateTime.weekday(.wide).day().month(.wide).year().locale(Self.mx))
                     : d.formatted(.dateTime.day().month().year().locale(Self.mx))
    }
}
