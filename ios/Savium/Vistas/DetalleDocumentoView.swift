import SwiftUI
import PDFKit
import PhotosUI
import VisionKit
import SaviumCore

struct DetalleDocumentoView: View {
    let id: String
    @Binding var copiado: String?
    @Environment(DocumentosStore.self) private var store
    @Environment(Sesion.self) private var sesion
    @State private var compartiendo: Compartir?
    @State private var escaneando = false
    @State private var fotosElegidas: [PhotosPickerItem] = []
    @State private var eligiendoFotos = false
    @State private var nuevas: [Data]?
    @State private var guardando = false
    @State private var fallo: String?

    var body: some View {
        if let d = store.documentos.first(where: { $0.id == id }) {
            contenido(d)
        } else {
            ContentUnavailableView("Ya no existe", systemImage: "doc.questionmark")
        }
    }

    private func contenido(_ d: Documento) -> some View {
        let p = store.persona(d.personaId)
        return List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Label(d.tipo.categoria.titulo, systemImage: d.tipo.categoria.icono)
                        .font(.caption.weight(.semibold)).foregroundStyle(d.tipo.categoria.color)
                    Text(d.titulo).font(.title2.bold())
                    if let p { Text(p.nombre).foregroundStyle(.secondary) }
                }
                .padding(.vertical, 4)
                if let n = d.numeroLimpio {
                    BotonCopiar(etiqueta: d.info.numero, valor: n, grande: true) { avisar("\(d.info.numero) copiado") }
                }
                ForEach(Array(d.datos.enumerated()), id: \.offset) { _, x in
                    if !x.valor.trimmingCharacters(in: .whitespaces).isEmpty {
                        BotonCopiar(etiqueta: x.etiqueta, valor: x.valor.trimmingCharacters(in: .whitespaces)) { avisar("\(x.etiqueta) copiado") }
                    }
                }
            }

            Section {
                if let pais = d.pais, !pais.isEmpty { LabeledContent("País", value: pais) }
                if let e = d.emitido { LabeledContent("Expedición", value: Documentos.fechaCorta(e)) }
                if let v = d.vence {
                    LabeledContent("Vencimiento") {
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(Documentos.fechaCorta(v))
                            Text(Documentos.textoVigencia(v, now: .now, calendario: .current)).font(.caption)
                                .foregroundStyle(color(Documentos.vigencia(d, now: .now, calendario: .current)))
                        }
                    }
                }
                if let n = p?.nacimiento, [.identidad, .viaje].contains(d.tipo.categoria) {
                    LabeledContent("Fecha de nacimiento", value: Documentos.fechaCorta(n))
                }
                if let s = p?.tipoSangre, d.tipo.categoria == .salud { LabeledContent("Tipo de sangre", value: s) }
            }

            if let notas = d.notas?.trimmingCharacters(in: .whitespacesAndNewlines), !notas.isEmpty {
                Section("Notas") { Text(notas) }
            }

            Section {
                if d.archivos.isEmpty {
                    Text("Sin fotos ni PDF.").foregroundStyle(.secondary)
                }
                ForEach(d.archivos, id: \.self) { ruta in VistaArchivo(ruta: ruta) }
                Menu {
                    if VNDocumentCameraViewController.isSupported {
                        Button { escaneando = true } label: { Label("Escanear con la cámara", systemImage: "doc.viewfinder") }
                    }
                    Button { eligiendoFotos = true } label: { Label("Elegir de Fotos", systemImage: "photo.on.rectangle") }
                } label: {
                    Label(d.archivos.isEmpty ? "Añadir fotos" : "Escanear de nuevo", systemImage: "doc.viewfinder")
                }
                .disabled(guardando)
                if guardando { HStack { ProgressView(); Text("Subiendo…").foregroundStyle(.secondary) } }
            } header: {
                Text("Fotos y PDF")
            } footer: {
                Text("Para cambiar los datos o recortar un PDF, usa la web.")
            }
        }
        .navigationTitle(d.titulo)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { compartiendo = Compartir(documentos: [d]) } label: { Image(systemName: "square.and.arrow.up") }
                    .accessibilityLabel("Compartir")
            }
        }
        .sheet(item: $compartiendo) { c in HojaCompartir(compartir: c).environment(store) }
        .fullScreenCover(isPresented: $escaneando) {
            Escaner { paginas in
                escaneando = false
                if !paginas.isEmpty { nuevas = paginas.compactMap { Imagen.jpeg($0) } }
            }
            .ignoresSafeArea()
        }
        .photosPicker(isPresented: $eligiendoFotos, selection: $fotosElegidas, maxSelectionCount: 4, matching: .images)
        .onChange(of: fotosElegidas) { _, items in
            guard !items.isEmpty else { return }
            Task {
                var datos: [Data] = []
                for i in items {
                    if let data = try? await i.loadTransferable(type: Data.self), let img = UIImage(data: data), let j = Imagen.jpeg(img) { datos.append(j) }
                }
                fotosElegidas = []
                if !datos.isEmpty { nuevas = datos }
            }
        }
        .confirmationDialog(textoConfirmar(d), isPresented: Binding(get: { nuevas != nil }, set: { if !$0 { nuevas = nil } }), titleVisibility: .visible) {
            if !d.archivos.isEmpty {
                Button("Sustituir lo que tenía") { guardar(d, sustituir: true) }
                Button("Añadir a lo que tenía") { guardar(d, sustituir: false) }
            } else {
                Button("Guardar") { guardar(d, sustituir: true) }
            }
            Button("Cancelar", role: .cancel) { nuevas = nil }
        }
        .alert(fallo ?? "", isPresented: Binding(get: { fallo != nil }, set: { if !$0 { fallo = nil } })) {
            Button("Aceptar", role: .cancel) {}
        }
        .overlay(alignment: .bottom) { if let copiado { AvisoCopiado(texto: copiado) } }
        .animation(.snappy, value: copiado)
        .safeAreaInset(edge: .bottom, spacing: 0) { Color.clear.frame(height: BarraPestanas.alto) }
    }

    private func textoConfirmar(_ d: Documento) -> String {
        let n = nuevas?.count ?? 0
        return "\(n) foto\(n == 1 ? "" : "s") para \(d.titulo)"
    }

    private func guardar(_ d: Documento, sustituir: Bool) {
        guard let jpegs = nuevas, let usuario = sesion.userId else { return }
        nuevas = nil
        guardando = true
        Task {
            defer { guardando = false }
            do { try await store.guardarFotos(jpegs, en: d, usuario: usuario, sustituir: sustituir) }
            catch { fallo = "No se pudieron subir las fotos. Revisa la conexión y vuelve a intentarlo." }
        }
    }

    private func avisar(_ t: String) {
        copiado = t
        Task { try? await Task.sleep(for: .seconds(1.6)); if copiado == t { copiado = nil } }
    }

    private func color(_ v: Vigencia) -> Color {
        switch v { case .vencido: .red; case .porVencer: .orange; default: .secondary }
    }
}

/// Fila con un número que se copia con un toque.
struct BotonCopiar: View {
    let etiqueta: String
    let valor: String
    var grande = false
    let alCopiar: () -> Void
    var body: some View {
        Button {
            Portapapeles.copiar(valor)
            alCopiar()
        } label: {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(etiqueta).font(.caption).foregroundStyle(.secondary)
                    Text(valor).font(grande ? .title3.monospaced().weight(.semibold) : .body.monospaced())
                        .foregroundStyle(.primary).textSelection(.enabled)
                }
                Spacer()
                Image(systemName: "doc.on.doc").foregroundStyle(Color.accentColor)
            }
        }
        .accessibilityHint("Copia \(etiqueta)")
    }
}

/// Una foto o un PDF del documento, descargado al verlo. El PDF se abre a pantalla completa.
struct VistaArchivo: View {
    let ruta: String
    @Environment(DocumentosStore.self) private var store
    @State private var datos: Data?
    @State private var fallo = false
    @State private var abierto = false
    private var esPDF: Bool { ruta.lowercased().hasSuffix(".pdf") }

    var body: some View {
        Group {
            if let datos {
                if esPDF, let doc = PDFDocument(data: datos) {
                    Button { abierto = true } label: {
                        Label("PDF · \(doc.pageCount) hoja\(doc.pageCount == 1 ? "" : "s")", systemImage: "doc.richtext")
                    }
                    .fullScreenCover(isPresented: $abierto) { VisorPDF(documento: doc) }
                } else if let img = UIImage(data: datos) {
                    Button { abierto = true } label: {
                        Image(uiImage: img).resizable().scaledToFit().clipShape(.rect(cornerRadius: 10))
                    }
                    .buttonStyle(.plain)
                    .fullScreenCover(isPresented: $abierto) { VisorFoto(imagen: img) }
                } else {
                    Text("No se puede mostrar este archivo.").foregroundStyle(.secondary)
                }
            } else if fallo {
                Button("No se pudo descargar. Reintentar") { Task { await cargar() } }
            } else {
                HStack { ProgressView(); Text("Descargando…").foregroundStyle(.secondary) }
            }
        }
        .task { await cargar() }
    }

    private func cargar() async {
        fallo = false
        do { datos = try await store.archivo(ruta) } catch { fallo = true }
    }
}

struct VisorPDF: View {
    let documento: PDFDocument
    @Environment(\.dismiss) private var cerrar
    var body: some View {
        NavigationStack {
            PDFKitVista(documento: documento).ignoresSafeArea(edges: .bottom)
                .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Cerrar") { cerrar() } } }
                .navigationBarTitleDisplayMode(.inline)
        }
    }
}

struct PDFKitVista: UIViewRepresentable {
    let documento: PDFDocument
    func makeUIView(context: Context) -> PDFView {
        let v = PDFView()
        v.document = documento
        v.autoScales = true
        v.displayMode = .singlePageContinuous
        return v
    }
    func updateUIView(_ v: PDFView, context: Context) {}
}

struct VisorFoto: View {
    let imagen: UIImage
    @Environment(\.dismiss) private var cerrar
    @State private var zoom: CGFloat = 1
    var body: some View {
        NavigationStack {
            Image(uiImage: imagen).resizable().scaledToFit()
                .scaleEffect(zoom)
                .gesture(MagnifyGesture().onChanged { zoom = max(1, min(4, $0.magnification)) }.onEnded { _ in withAnimation { zoom = 1 } })
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.black)
                .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Cerrar") { cerrar() } } }
                .toolbarBackground(.black, for: .navigationBar)
                .preferredColorScheme(.dark)
        }
    }
}

/// Escáner de documentos de Apple: detecta los bordes y endereza cada página.
struct Escaner: UIViewControllerRepresentable {
    let terminar: ([UIImage]) -> Void
    func makeCoordinator() -> Coordinador { Coordinador(terminar) }
    func makeUIViewController(context: Context) -> VNDocumentCameraViewController {
        let c = VNDocumentCameraViewController()
        c.delegate = context.coordinator
        return c
    }
    func updateUIViewController(_ c: VNDocumentCameraViewController, context: Context) {}

    final class Coordinador: NSObject, VNDocumentCameraViewControllerDelegate {
        let terminar: ([UIImage]) -> Void
        init(_ terminar: @escaping ([UIImage]) -> Void) { self.terminar = terminar }
        func documentCameraViewController(_ c: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
            terminar((0..<scan.pageCount).map { scan.imageOfPage(at: $0) })
        }
        func documentCameraViewControllerDidCancel(_ c: VNDocumentCameraViewController) { terminar([]) }
        func documentCameraViewController(_ c: VNDocumentCameraViewController, didFailWithError error: Error) { terminar([]) }
    }
}

enum Imagen {
    /// JPEG de como mucho 2000 px por lado (de sobra para leer un pasaporte) y calidad 0,82, como la web.
    static func jpeg(_ img: UIImage, lado: CGFloat = 2000) -> Data? {
        let s = img.size
        let escala = min(1, lado / max(s.width, s.height))
        let destino = CGSize(width: (s.width * escala).rounded(), height: (s.height * escala).rounded())
        let formato = UIGraphicsImageRendererFormat.default()
        formato.scale = 1
        let r = UIGraphicsImageRenderer(size: destino, format: formato).image { _ in img.draw(in: CGRect(origin: .zero, size: destino)) }
        return r.jpegData(compressionQuality: 0.82)
    }
}
