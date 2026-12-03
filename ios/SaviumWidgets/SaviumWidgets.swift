import AppIntents
import SwiftUI
import WidgetKit

private let verde = Color(red: 0x23 / 255, green: 0x90 / 255, blue: 0x05 / 255)
private let mx = Locale(identifier: "es_MX")

@main
struct SaviumWidgets: WidgetBundle {
    var body: some Widget {
        ProximosWidget()
        ApuntarWidget()
        ApuntarControl()
    }
}

// MARK: - Próximos pagos

struct EntradaProximos: TimelineEntry {
    let date: Date
    let instantanea: InstantaneaWidget?
}

struct ProveedorProximos: TimelineProvider {
    func placeholder(in context: Context) -> EntradaProximos { EntradaProximos(date: .now, instantanea: .ejemplo) }
    func getSnapshot(in context: Context, completion: @escaping (EntradaProximos) -> Void) {
        completion(EntradaProximos(date: .now, instantanea: context.isPreview ? .ejemplo : InstantaneaWidget.leer()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<EntradaProximos>) -> Void) {
        // Se redibuja a medianoche para que «en N días» siga siendo cierto; la app lo refresca tras cada carga.
        let manana = Calendar.current.startOfDay(for: .now.addingTimeInterval(86_400))
        completion(Timeline(entries: [EntradaProximos(date: .now, instantanea: InstantaneaWidget.leer())], policy: .after(manana)))
    }
}

extension InstantaneaWidget {
    static let ejemplo = InstantaneaWidget(actualizado: .now, proximos: [
        .init(id: "1", concepto: "Seguro del coche", fecha: .now.addingTimeInterval(2 * 86_400), icono: "shield.lefthalf.filled"),
        .init(id: "2", concepto: "Internet", fecha: .now.addingTimeInterval(5 * 86_400), icono: "repeat"),
        .init(id: "3", concepto: "Predial", fecha: .now.addingTimeInterval(12 * 86_400), icono: "house.fill"),
    ], atencion: 1)
}

private func cuando(_ fecha: Date) -> String {
    let cal = Calendar.current
    let dias = cal.dateComponents([.day], from: cal.startOfDay(for: .now), to: cal.startOfDay(for: fecha)).day ?? 0
    switch dias {
    case ..<0: return "vencido"
    case 0: return "hoy"
    case 1: return "mañana"
    case 2...6: return "en \(dias) días"
    default: return fecha.formatted(.dateTime.day().month(.abbreviated).locale(mx))
    }
}

struct VistaProximos: View {
    @Environment(\.widgetFamily) private var familia
    let entrada: EntradaProximos

    var body: some View {
        let futuros = entrada.instantanea?.proximos.filter { Calendar.current.startOfDay(for: $0.fecha) >= Calendar.current.startOfDay(for: .now) } ?? []
        switch familia {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Label("Por pagar", systemImage: "calendar").font(.caption2.weight(.semibold)).widgetAccentable()
                if futuros.isEmpty {
                    Text("Nada próximo").font(.caption)
                } else {
                    ForEach(futuros.prefix(2)) { p in
                        Text("\(p.concepto) · \(cuando(p.fecha))").font(.caption).lineLimit(1)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .accessoryInline:
            if let p = futuros.first { Text("\(p.concepto) \(cuando(p.fecha))") } else { Text("Nada por pagar") }
        default:
            let maximo = familia == .systemSmall ? 3 : familia == .systemMedium ? 4 : 8
            VStack(alignment: .leading, spacing: familia == .systemSmall ? 6 : 8) {
                HStack {
                    Text("Próximos pagos").font(.footnote.weight(.semibold)).foregroundStyle(verde)
                    Spacer()
                    if let n = entrada.instantanea?.atencion, n > 0 {
                        Label("\(n)", systemImage: "exclamationmark.circle.fill").font(.caption2.bold()).foregroundStyle(.orange)
                            .accessibilityLabel("\(n) vencimientos piden atención")
                    }
                }
                if entrada.instantanea == nil {
                    Spacer()
                    Text("Abre Savium para ver tus próximos pagos.").font(.caption).foregroundStyle(.secondary)
                    Spacer()
                } else if futuros.isEmpty {
                    Spacer()
                    Label("Nada en los próximos días", systemImage: "checkmark.circle").font(.caption).foregroundStyle(.secondary)
                    Spacer()
                } else {
                    ForEach(futuros.prefix(maximo)) { p in
                        HStack(spacing: 8) {
                            if familia != .systemSmall {
                                Image(systemName: p.icono).font(.caption).foregroundStyle(verde).frame(width: 16)
                            }
                            Text(p.concepto).font(.caption).lineLimit(1)
                            Spacer(minLength: 4)
                            Text(cuando(p.fecha)).font(.caption2.weight(.medium)).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                    Spacer(minLength: 0)
                }
            }
        }
    }
}

struct ProximosWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "proximos", provider: ProveedorProximos()) { e in
            VistaProximos(entrada: e).containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Próximos pagos")
        .description("Lo que vence en los próximos días. Sin importes.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Apuntar

struct EntradaFija: TimelineEntry { let date: Date }

struct ProveedorFijo: TimelineProvider {
    func placeholder(in context: Context) -> EntradaFija { EntradaFija(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (EntradaFija) -> Void) { completion(EntradaFija(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<EntradaFija>) -> Void) {
        completion(Timeline(entries: [EntradaFija(date: .now)], policy: .never))
    }
}

struct VistaApuntar: View {
    @Environment(\.widgetFamily) private var familia
    var body: some View {
        if familia == .accessoryCircular {
            Button(intent: ApuntarGastoIntent()) {
                ZStack { AccessoryWidgetBackground(); Image(systemName: "plus").font(.title2.weight(.semibold)) }
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Apuntar gasto")
        } else {
            Button(intent: ApuntarGastoIntent()) {
                VStack(spacing: 10) {
                    Image(systemName: "plus").font(.system(size: 30, weight: .semibold)).foregroundStyle(.white)
                        .frame(width: 62, height: 62).background(verde.gradient, in: .circle)
                    Text("Apuntar").font(.footnote.weight(.semibold))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .buttonStyle(.plain)
        }
    }
}

struct ApuntarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "apuntar", provider: ProveedorFijo()) { _ in
            VistaApuntar().containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Apuntar")
        .description("Abre Savium para apuntar un gasto o un ingreso.")
        .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

// MARK: - Centro de control

struct ApuntarControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "com.manoloto.savium.apuntar") {
            ControlWidgetButton(action: ApuntarGastoIntent()) {
                Label("Apuntar gasto", systemImage: "plus.circle.fill")
            }
        }
        .displayName("Apuntar gasto")
        .description("Abre Savium con la hoja de apuntar.")
    }
}
