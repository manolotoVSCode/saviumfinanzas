import Charts
import SwiftUI
import SaviumCore

/// Informes de la web (comparativo de ingresos, de gastos e historial de patrimonio) con Swift Charts.
struct InformesView: View {
    enum Vista: String, CaseIterable { case gastos = "Gastos", ingresos = "Ingresos", patrimonio = "Patrimonio" }

    @Environment(DatosStore.self) private var datos
    @Environment(AppModel.self) private var app
    @State private var vista: Vista

    init(vista: Vista = .gastos) { _vista = State(initialValue: vista) }

    var body: some View {
        Group {
            if let movs = datos.historial {
                switch vista {
                case .gastos: ComparativoMensual(lado: .gastos, movimientos: movs)
                case .ingresos: ComparativoMensual(lado: .ingresos, movimientos: movs)
                case .patrimonio: HistorialPatrimonio(movimientos: movs)
                }
            } else if datos.cargandoHistorial {
                ProgressView("Cargando tu historial…")
            } else {
                ContentUnavailableView {
                    Label("Sin conexión", systemImage: "wifi.slash")
                } description: {
                    Text("No se pudo cargar el historial de movimientos.")
                } actions: {
                    Button("Reintentar") { Task { await datos.cargarHistorial(forzar: true) } }.buttonStyle(.glassProminent)
                }
            }
        }
        .navigationTitle("Informes")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                Picker("Informe", selection: $vista.animation()) { ForEach(Vista.allCases, id: \.self) { Text($0.rawValue) } }
                    .pickerStyle(.segmented).fixedSize()
            }
        }
        .task { await datos.cargarHistorial() }
        .refreshable { await datos.cargarHistorial(forzar: true) }
        .sensoryFeedback(.selection, trigger: vista)
    }
}

// MARK: - Ingresos y gastos por mes

private struct ComparativoMensual: View {
    let lado: Informes.Lado
    let movimientos: [Transaccion]
    @Environment(DatosStore.self) private var datos
    @Environment(AppModel.self) private var app
    @State private var meses = 6
    @State private var divisa: String?
    @State private var elegido: String?

    private var color: Color { lado == .gastos ? .red : .green }

    var body: some View {
        let moneda = divisa ?? app.divisa.rawValue
        let datosMes = Informes.mensual(lado, movimientos: movimientos, categorias: datos.categorias, divisa: moneda, meses: meses,
                                        now: .now, calendario: .current)
        let r = Informes.resumen(datosMes)
        let seleccion = datosMes.first { $0.corta == elegido } ?? datosMes.last
        let divisas = Informes.divisas(lado, movimientos: movimientos)
        List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Text(lado == .gastos ? "Gasto promedio al mes" : "Ingreso promedio al mes").font(.subheadline).foregroundStyle(.secondary)
                    Importe(valor: r.promedio, divisa: moneda, estilo: .largeTitle.bold()).minimumScaleFactor(0.5).lineLimit(1)
                    if let t = r.tendencia { Tendencia(porcentaje: t, subirEsBueno: lado == .ingresos) }
                }
                .padding(.vertical, 4)
                Chart(datosMes) { m in
                    BarMark(x: .value("Mes", m.corta), y: .value("Total", m.total))
                        .foregroundStyle(color.gradient)
                        .opacity(seleccion?.id == m.id ? 1 : 0.35)
                        .cornerRadius(6)
                    if r.promedio > 0 {
                        RuleMark(y: .value("Promedio", r.promedio))
                            .foregroundStyle(.secondary)
                            .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 4]))
                    }
                }
                .chartXSelection(value: $elegido)
                .chartYAxis { AxisMarks { v in AxisGridLine(); AxisValueLabel { if let d = v.as(Double.self) { Text(d, format: .number.notation(.compactName)) } } } }
                .frame(height: 220)
                .padding(.vertical, 8)
                .accessibilityLabel("Gráfica de \(lado == .gastos ? "gastos" : "ingresos") por mes")
                Picker("Periodo", selection: $meses) {
                    Text("6 meses").tag(6)
                    Text("12 meses").tag(12)
                }
                .pickerStyle(.segmented)
            } footer: {
                Text("Meses cerrados, solo en \(moneda) y sin convertir, como en la web. Toca una barra para ver su detalle.")
            }

            if let s = seleccion {
                Section {
                    FilaImporte { Importe(valor: s.total, divisa: moneda).bold() } label: { Text("Total") }
                    let total = max(s.total, 0.01)
                    ForEach(s.desglose) { p in
                        NavigationLink {
                            MovimientosDeInforme(lado: lado, mes: s, parte: p.nombre, divisa: moneda, movimientos: movimientos)
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                FilaImporte { Importe(valor: p.total, divisa: moneda) } label: { Text(p.nombre).lineLimit(1) }
                                ProgressView(value: p.total, total: total).tint(color)
                            }
                        }
                    }
                } header: {
                    Text(s.etiqueta)
                } footer: {
                    Text(s.movimientos == 1 ? "1 movimiento" : "\(s.movimientos) movimientos")
                }
            }

            Section {
                if let m = r.maximo { FilaImporte { Importe(valor: m.total, divisa: moneda) } label: { Label("Mes más alto · \(m.etiqueta)", systemImage: "arrow.up") } }
                if let m = r.minimo { FilaImporte { Importe(valor: m.total, divisa: moneda) } label: { Label("Mes más bajo · \(m.etiqueta)", systemImage: "arrow.down") } }
                if divisas.count > 1 {
                    Picker("Divisa", selection: Binding(get: { moneda }, set: { divisa = $0 })) {
                        ForEach(divisas, id: \.self) { Text($0) }
                    }
                }
            }
        }
        .onChange(of: meses) { elegido = nil }
    }
}

/// Movimientos de una categoría (gastos) o subcategoría (ingresos) en un mes, como el desglose de la web.
private struct MovimientosDeInforme: View {
    let lado: Informes.Lado
    let mes: Informes.Mes
    let parte: String
    let divisa: String
    let movimientos: [Transaccion]
    @Environment(DatosStore.self) private var datos

    var body: some View {
        let ids = Set(datos.categorias.filter { (lado == .gastos ? $0.categoria : $0.subcategoria) == parte && $0.tipo == (lado == .gastos ? "Gastos" : "Ingreso") }.map(\.id))
        let lista = movimientos.filter {
            ids.contains($0.subcategoriaId) && $0.divisa == divisa && (lado == .gastos ? $0.gasto : $0.ingreso) > 0 && $0.fecha.hasPrefix(mes.id)
        }.sorted { $0.fecha > $1.fecha }
        List(lista) { t in
            FilaImporte {
                Importe(valor: lado == .gastos ? -t.gasto : t.ingreso, divisa: t.divisa)
            } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(t.comentario.isEmpty ? (datos.categoria(t.subcategoriaId)?.subcategoria ?? "Movimiento") : t.comentario).lineLimit(2)
                    Text("\(t.dia(en: .current).formatted(.dateTime.day().month().locale(Locale(identifier: "es_MX")))) · \(datos.cuenta(t.cuentaId)?.nombre ?? "")")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
        }
        .navigationTitle(parte)
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - Patrimonio

private struct HistorialPatrimonio: View {
    let movimientos: [Transaccion]
    @Environment(DatosStore.self) private var datos
    @Environment(AppModel.self) private var app
    @State private var meses: Int? = 24
    @State private var elegido: Date?

    var body: some View {
        let d = app.divisa.rawValue
        let cal = Calendar.current
        let puntos = Informes.historialPatrimonio(cuentas: datos.cuentas, movimientos: movimientos, tasas: app.tasas, moneda: app.divisa,
                                                  now: .now, calendario: .current, meses: meses)
        let ultimo = puntos.last
        let marcado = elegido.flatMap { e in puntos.first { cal.isDate($0.inicio(cal), equalTo: e, toGranularity: .month) } }
        List {
            if let u = ultimo {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(marcado.map { "Patrimonio en \($0.etiqueta)" } ?? "Patrimonio neto").font(.subheadline).foregroundStyle(.secondary)
                        Importe(valor: (marcado ?? u).patrimonio, divisa: d, estilo: .largeTitle.bold()).minimumScaleFactor(0.5).lineLimit(1)
                            .contentTransition(.numericText())
                    }
                    .padding(.vertical, 4)
                    Chart(puntos) { p in
                        AreaMark(x: .value("Mes", p.inicio(cal), unit: .month), y: .value("Patrimonio", p.patrimonio))
                            .foregroundStyle(LinearGradient(colors: [.accentColor.opacity(0.35), .accentColor.opacity(0.02)], startPoint: .top, endPoint: .bottom))
                            .interpolationMethod(.monotone)
                        LineMark(x: .value("Mes", p.inicio(cal), unit: .month), y: .value("Patrimonio", p.patrimonio))
                            .foregroundStyle(Color.accentColor)
                            .interpolationMethod(.monotone)
                            .lineStyle(StrokeStyle(lineWidth: 2.5))
                        if let m = marcado, m.id == p.id {
                            RuleMark(x: .value("Mes", p.inicio(cal), unit: .month)).foregroundStyle(.secondary.opacity(0.5))
                            PointMark(x: .value("Mes", p.inicio(cal), unit: .month), y: .value("Patrimonio", p.patrimonio)).foregroundStyle(Color.accentColor)
                        }
                    }
                    .chartXSelection(value: $elegido)
                    .chartXAxis {
                        AxisMarks(values: .automatic(desiredCount: 4)) { v in
                            AxisGridLine()
                            AxisValueLabel { if let f = v.as(Date.self) { Text(f.formatted(.dateTime.month(.abbreviated).year(.twoDigits).locale(Locale(identifier: "es_MX")))) } }
                        }
                    }
                    .chartYAxis { AxisMarks { v in AxisGridLine(); AxisValueLabel { if let n = v.as(Double.self) { Text(n, format: .number.notation(.compactName)) } } } }
                    .frame(height: 240)
                    .padding(.vertical, 8)
                    .accessibilityLabel("Gráfica del patrimonio neto por mes")
                    Picker("Periodo", selection: $meses) {
                        Text("12 m").tag(Int?.some(12))
                        Text("24 m").tag(Int?.some(24))
                        Text("36 m").tag(Int?.some(36))
                        Text("Todo").tag(Int?.none)
                    }
                    .pickerStyle(.segmented)
                } footer: {
                    Text("Reconstruido con tus movimientos y las tasas de hoy, como en la web. Toca la gráfica para ver un mes.")
                }
                Section("Variación") {
                    if puntos.count > 1 { variacion("Contra el mes anterior", desde: puntos[puntos.count - 2], hasta: u) }
                    if puntos.count > 12 { variacion("En 12 meses", desde: puntos[puntos.count - 13], hasta: u) }
                    if let p = puntos.first, puntos.count > 1 { variacion("Desde \(p.etiqueta)", desde: p, hasta: u) }
                    if let mejor = puntos.max(by: { $0.patrimonio < $1.patrimonio }) {
                        FilaImporte { Importe(valor: mejor.patrimonio, divisa: d) } label: { Label("Mejor mes · \(mejor.etiqueta)", systemImage: "star") }
                    }
                }
                Section("Al cierre de \((marcado ?? u).etiqueta)") {
                    Linea(titulo: "Activos", valor: (marcado ?? u).activos, divisa: d)
                    Linea(titulo: "Pasivos", valor: (marcado ?? u).pasivos, divisa: d)
                }
            }
        }
        .overlay { if puntos.isEmpty { ContentUnavailableView("Sin historial", systemImage: "chart.line.uptrend.xyaxis") } }
        .onChange(of: meses) { elegido = nil }
    }

    private func variacion(_ titulo: String, desde a: Informes.PuntoPatrimonio, hasta b: Informes.PuntoPatrimonio) -> some View {
        let dif = b.patrimonio - a.patrimonio
        let pct = abs(a.patrimonio) > 0.005 ? dif / abs(a.patrimonio) * 100 : nil
        return FilaImporte {
            VStack(alignment: .trailing, spacing: 2) {
                Text((dif > 0 ? "+" : "") + Formato.importe(dif, app.divisa.rawValue)).monospacedDigit()
                    .foregroundStyle(abs(dif) < 0.005 ? Color.secondary : dif > 0 ? Color.green : Color.red)
                if let pct { Text((pct > 0 ? "+" : "") + Formato.porcentaje(pct / 100, decimales: 1)).font(.caption).foregroundStyle(.secondary) }
            }
        } label: { Text(titulo) }
    }
}

/// «▲ 12 % contra el mes anterior», en verde o rojo según convenga.
struct Tendencia: View {
    let porcentaje: Double
    let subirEsBueno: Bool
    var body: some View {
        let estable = abs(porcentaje) <= 1
        let bueno = (porcentaje > 0) == subirEsBueno
        HStack(spacing: 4) {
            Image(systemName: estable ? "minus" : porcentaje > 0 ? "arrow.up.right" : "arrow.down.right")
            Text("\(Formato.porcentaje(abs(porcentaje) / 100, decimales: 1)) contra el mes anterior")
        }
        .font(.footnote.weight(.medium))
        .foregroundStyle(estable ? Color.secondary : bueno ? Color.green : Color.red)
    }
}
