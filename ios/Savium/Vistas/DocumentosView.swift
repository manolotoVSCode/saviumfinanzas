import SwiftUI
import SaviumCore

/// Documentos de la familia (como la web 11.13): ver por persona, buscar por palabra y país, copiar el número
/// con un toque, abrir fotos y PDF, compartir uno o varios y escanear fotos nuevas. El alta y la edición, en la web.
/// Solo el titular: ResumenView no enseña la fila a lectoras ni en el señuelo.
struct DocumentosView: View {
    @State private var store = DocumentosStore()
    @State private var persona: String?            // nil = toda la familia
    @State private var texto = ""
    @State private var pais: String?
    @State private var seleccionando = false
    @State private var seleccion = Set<String>()
    @State private var compartiendo: Compartir?
    @State private var copiado: String?

    private var visibles: [Documento] {
        let base = store.ordenados.filter { persona == nil || $0.personaId == persona }
        return Documentos.filtrar(base, personas: store.personas, texto: texto, pais: pais)
    }

    var body: some View {
        Group {
            if !store.cargado {
                if let e = store.error {
                    ContentUnavailableView { Label("Sin conexión", systemImage: "wifi.slash") } description: { Text(e) } actions: {
                        Button("Reintentar") { Task { await store.cargar() } }
                    }
                } else {
                    ProgressView()
                }
            } else if store.documentos.isEmpty {
                ContentUnavailableView("Sin documentos", systemImage: "person.text.rectangle",
                                       description: Text("Da de alta a la familia y sus documentos en la web, en Documentos."))
            } else {
                lista
            }
        }
        .navigationTitle("Documentos")
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $texto, placement: .navigationBarDrawer(displayMode: .always), prompt: "Buscar nombre, número o país")
        .toolbar { barra }
        .task { if !store.cargado { await store.cargar() } }
        .refreshable { await store.cargar() }
        .onDisappear { store.olvidarArchivos() }
        .sheet(item: $compartiendo) { c in HojaCompartir(compartir: c).environment(store) }
        .overlay(alignment: .bottom) { if let copiado { AvisoCopiado(texto: copiado) } }
        .animation(.snappy, value: copiado)
        // Las vistas empujadas no heredan el hueco de la barra de pestañas: sin esto, la última fila
        // y el botón de compartir quedan debajo de ella.
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 0) {
                if seleccionando {
                    Button {
                        let docs = visibles.filter { seleccion.contains($0.id) }
                        compartiendo = Compartir(documentos: docs)
                    } label: {
                        Label(seleccion.isEmpty ? "Elige documentos" : "Compartir \(seleccion.count) juntos", systemImage: "square.and.arrow.up")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent).controlSize(.large)
                    .disabled(seleccion.isEmpty)
                    .padding(.horizontal).padding(.bottom, 8)
                }
                Color.clear.frame(height: BarraPestanas.alto)
            }
        }
    }

    @ToolbarContentBuilder private var barra: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(seleccionando ? "Listo" : "Seleccionar") {
                seleccionando.toggle()
                seleccion.removeAll()
            }
            .disabled(store.documentos.isEmpty)
        }
        let paises = Documentos.paises(store.documentos)
        if paises.count > 1 {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Picker("País", selection: $pais) {
                        Text("Todos los países").tag(String?.none)
                        ForEach(paises, id: \.self) { Text($0).tag(String?.some($0)) }
                    }
                } label: {
                    Image(systemName: pais == nil ? "globe" : "globe.badge.chevron.backward")
                        .symbolVariant(pais == nil ? .none : .fill)
                }
                .accessibilityLabel(pais.map { "País: \($0)" } ?? "Filtrar por país")
            }
        }
    }

    private var lista: some View {
        List {
            Section {
                FiltroPersonas(personas: store.personas, elegida: $persona)
                    .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                if let p = persona.flatMap(store.persona) { FichaPersona(persona: p) }
                if let pais {
                    Button { self.pais = nil } label: { Label("Solo \(pais) · quitar filtro", systemImage: "xmark.circle.fill") }
                        .font(.footnote)
                }
            }
            if visibles.isEmpty {
                ContentUnavailableView.search(text: texto)
            }
            ForEach(Documentos.porCategoria(visibles), id: \.categoria) { grupo in
                Section(grupo.categoria.titulo) {
                    ForEach(grupo.documentos) { d in fila(d) }
                }
            }
        }
    }

    @ViewBuilder private func fila(_ d: Documento) -> some View {
        let p = store.persona(d.personaId)
        if seleccionando {
            Button {
                if seleccion.contains(d.id) { seleccion.remove(d.id) } else { seleccion.insert(d.id) }
            } label: {
                HStack {
                    Image(systemName: seleccion.contains(d.id) ? "checkmark.circle.fill" : "circle")
                        .font(.title3).foregroundStyle(seleccion.contains(d.id) ? Color.accentColor : .secondary)
                    FilaDocumento(documento: d, persona: persona == nil ? p : nil, copiar: nil)
                }
            }
            .tint(.primary)
        } else {
            NavigationLink {
                DetalleDocumentoView(id: d.id, copiado: $copiado).environment(store)
            } label: {
                FilaDocumento(documento: d, persona: persona == nil ? p : nil) { copiar($0, d) }
            }
            .swipeActions(edge: .trailing) {
                Button { compartiendo = Compartir(documentos: [d]) } label: { Label("Compartir", systemImage: "square.and.arrow.up") }
                    .tint(.accentColor)
            }
        }
    }

    private func copiar(_ valor: String, _ d: Documento) {
        Portapapeles.copiar(valor)
        let t = "\(d.info.numero) copiado"
        copiado = t
        Task { try? await Task.sleep(for: .seconds(1.6)); if copiado == t { copiado = nil } }
    }
}

// MARK: - Filas y fichas

/// Color e icono por categoría, como las tarjetas de la web.
extension CategoriaDocumento {
    var color: Color {
        switch self {
        case .identidad: .green
        case .viaje: .blue
        case .oficial: .orange
        case .salud: .pink
        case .banca: .purple
        case .otro: .gray
        }
    }
    var icono: String {
        switch self {
        case .identidad: "person.text.rectangle"
        case .viaje: "airplane"
        case .oficial: "number"
        case .salud: "cross.case"
        case .banca: "banknote"
        case .otro: "doc"
        }
    }
}

struct FilaDocumento: View {
    let documento: Documento
    /// Nombre de la persona: solo en la vista de toda la familia.
    let persona: Persona?
    let copiar: ((String) -> Void)?

    var body: some View {
        let c = documento.tipo.categoria
        HStack(alignment: .center, spacing: 12) {
            Image(systemName: c.icono)
                .font(.body.weight(.semibold)).foregroundStyle(c.color)
                .frame(width: 36, height: 36)
                .background(c.color.opacity(0.14), in: .rect(cornerRadius: 9))
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    if documento.fijado { Image(systemName: "pin.fill").font(.caption2).foregroundStyle(.secondary) }
                    Text(documento.titulo).font(.body.weight(.medium)).lineLimit(1)
                }
                if let n = documento.numeroLimpio {
                    Text(n).font(.subheadline.monospaced()).foregroundStyle(.secondary).lineLimit(1).truncationMode(.middle)
                }
                HStack(spacing: 6) {
                    if let persona { Text(persona.nombreCorto) }
                    if !documento.archivos.isEmpty {
                        HStack(spacing: 3) {
                            Image(systemName: documento.tienePDF ? "doc.richtext" : "photo")
                            Text(documento.tienePDF ? "PDF" : "\(documento.archivos.count) foto\(documento.archivos.count == 1 ? "" : "s")")
                        }
                    }
                }
                .font(.caption).foregroundStyle(.secondary)
            }
            Spacer(minLength: 4)
            VStack(alignment: .trailing, spacing: 6) {
                EtiquetaVigencia(documento: documento)
                if let copiar, let n = documento.numeroLimpio {
                    Button { copiar(n) } label: { Image(systemName: "doc.on.doc").font(.body) }
                        .buttonStyle(.borderless)
                        .accessibilityLabel("Copiar \(documento.info.numero)")
                }
            }
        }
        .padding(.vertical, 2)
    }
}

struct EtiquetaVigencia: View {
    let documento: Documento
    var body: some View {
        switch Documentos.vigencia(documento, now: .now, calendario: .current) {
        case .vencido: etiqueta("Vencido", .red)
        case .porVencer: etiqueta("Por vencer", .orange)
        case .vigente, .sinFecha: EmptyView()
        }
    }
    private func etiqueta(_ t: String, _ c: Color) -> some View {
        Text(t).font(.caption2.weight(.semibold)).foregroundStyle(c)
            .padding(.horizontal, 6).padding(.vertical, 2).background(c.opacity(0.14), in: .capsule)
    }
}

struct FiltroPersonas: View {
    let personas: [Persona]
    @Binding var elegida: String?
    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                chip("Familia", id: nil)
                ForEach(personas) { chip($0.nombreCorto, id: $0.id) }
            }
            .padding(.vertical, 4)
        }
    }
    private func chip(_ t: String, id: String?) -> some View {
        let activa = elegida == id
        return Button { elegida = id } label: {
            Text(t).font(.subheadline.weight(activa ? .semibold : .regular))
                .padding(.horizontal, 14).padding(.vertical, 7)
                .foregroundStyle(activa ? Color.white : Color.primary)
                .background(activa ? Color.accentColor : Color(.secondarySystemGroupedBackground), in: .capsule)
        }
        .buttonStyle(.plain)
    }
}

/// Nacimiento, edad y tipo de sangre de la persona elegida.
struct FichaPersona: View {
    let persona: Persona
    var body: some View {
        HStack(spacing: 12) {
            Text(persona.iniciales).font(.headline).foregroundStyle(.white)
                .frame(width: 44, height: 44).background(Color.accentColor.gradient, in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                Text(persona.nombre).font(.headline)
                if let n = persona.nacimiento {
                    Text("Nació el \(Documentos.fechaCorta(n))\(edad(n).map { " · \($0) años" } ?? "")")
                        .font(.subheadline).foregroundStyle(.secondary)
                }
            }
            Spacer()
            if let s = persona.tipoSangre {
                Label(s, systemImage: "drop.fill").font(.subheadline.weight(.semibold)).foregroundStyle(.red)
                    .padding(.horizontal, 8).padding(.vertical, 4).background(Color.red.opacity(0.12), in: .capsule)
                    .accessibilityLabel("Tipo de sangre \(s)")
            }
        }
    }
    private func edad(_ iso: String) -> Int? {
        guard let d = Fechas.diaLocal(iso, calendario: .current) else { return nil }
        return Calendar.current.dateComponents([.year], from: d, to: .now).year
    }
}

struct AvisoCopiado: View {
    let texto: String
    var body: some View {
        Label(texto, systemImage: "checkmark.circle.fill")
            .font(.subheadline.weight(.medium))
            .padding(.horizontal, 16).padding(.vertical, 10)
            .glassEffect(.regular, in: .capsule)
            .padding(.bottom, 12)
            .transition(.move(edge: .bottom).combined(with: .opacity))
    }
}

/// Los números se copian solo a este iPhone y caducan a los dos minutos: no pasan al Mac por Handoff
/// ni se quedan en el portapapeles.
enum Portapapeles {
    @MainActor static func copiar(_ valor: String) {
        UIPasteboard.general.setItems([[UIPasteboard.typeAutomatic: valor]],
                                      options: [.localOnly: true, .expirationDate: Date.now.addingTimeInterval(120)])
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }
}
