import SwiftUI
import UIKit
import SaviumCore

struct Compartir: Identifiable {
    let id = UUID()
    let documentos: [Documento]
}

/// Compartir uno o varios documentos: el texto agrupado por persona (como la web), que se puede retocar,
/// y si hay, sus fotos y PDF como archivos. Los archivos se escriben en una carpeta temporal que se borra al cerrar.
struct HojaCompartir: View {
    let compartir: Compartir
    @Environment(DocumentosStore.self) private var store
    @Environment(\.dismiss) private var cerrar
    @State private var nota = ""
    @State private var conArchivos = true
    @State private var preparando = false
    @State private var hoja: [Any]?
    @State private var fallo: String?
    @State private var copiadoTexto = false
    private let carpeta = FileManager.default.temporaryDirectory.appending(path: "compartir-\(UUID().uuidString)", directoryHint: .isDirectory)

    private var hayArchivos: Bool { compartir.documentos.contains { !$0.archivos.isEmpty } }
    private var cuantos: Int { compartir.documentos.reduce(0) { $0 + $1.archivos.count } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextEditor(text: $nota).font(.callout.monospaced()).frame(minHeight: 200)
                } header: {
                    Text(compartir.documentos.count == 1 ? "Texto" : "Texto de \(compartir.documentos.count) documentos")
                } footer: {
                    Text("Puedes quitar lo que no quieras enviar.")
                }
                if hayArchivos {
                    Section {
                        Toggle("Adjuntar \(cuantos) archivo\(cuantos == 1 ? "" : "s")", isOn: $conArchivos)
                    } footer: {
                        Text("Fotos en JPEG y los PDF tal cual, con el nombre del documento.")
                    }
                }
                Section {
                    Button {
                        Portapapeles.copiar(nota)
                        copiadoTexto = true
                    } label: { Label(copiadoTexto ? "Texto copiado" : "Copiar texto", systemImage: copiadoTexto ? "checkmark" : "doc.on.doc") }
                }
            }
            .navigationTitle("Compartir")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { cerrar() } }
                ToolbarItem(placement: .confirmationAction) {
                    if preparando { ProgressView() } else {
                        Button("Enviar…") { Task { await preparar() } }.fontWeight(.semibold)
                    }
                }
            }
            .sheet(isPresented: Binding(get: { hoja != nil }, set: { if !$0 { hoja = nil } })) {
                if let hoja { HojaActividad(elementos: hoja).presentationDetents([.medium, .large]).ignoresSafeArea() }
            }
            .alert(fallo ?? "", isPresented: Binding(get: { fallo != nil }, set: { if !$0 { fallo = nil } })) {
                Button("Aceptar", role: .cancel) {}
            }
        }
        .onAppear { if nota.isEmpty { nota = Documentos.textoNota(compartir.documentos, personas: store.personas) } }
        .onDisappear { try? FileManager.default.removeItem(at: carpeta) }
    }

    private func preparar() async {
        guard conArchivos && hayArchivos else { hoja = [nota]; return }
        preparando = true
        defer { preparando = false }
        do {
            try FileManager.default.createDirectory(at: carpeta, withIntermediateDirectories: true)
            var urls: [URL] = []
            var usados = Set<String>()
            for d in compartir.documentos {
                let base = nombre("\(d.titulo) - \(store.persona(d.personaId)?.nombre ?? "")")
                for (i, ruta) in d.archivos.enumerated() {
                    let ext = ruta.lowercased().hasSuffix(".pdf") ? "pdf" : "jpg"
                    var n = d.archivos.count > 1 ? "\(base) (\(i + 1))" : base
                    while usados.contains("\(n).\(ext)") { n += " bis" }
                    usados.insert("\(n).\(ext)")
                    let url = carpeta.appending(path: "\(n).\(ext)")
                    try await store.archivo(ruta).write(to: url, options: .completeFileProtection)
                    urls.append(url)
                }
            }
            hoja = [nota] + urls
        } catch {
            fallo = "No se pudieron preparar los archivos. Revisa la conexión."
        }
    }

    /// Sin acentos ni símbolos, como el nombre de archivo de la web.
    private func nombre(_ s: String) -> String {
        let limpio = s.folding(options: .diacriticInsensitive, locale: Locale(identifier: "es"))
            .unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || " ()-".unicodeScalars.contains($0) }
        let t = String(String.UnicodeScalarView(limpio)).split(separator: " ").joined(separator: " ")
        return t.isEmpty ? "Documento" : t
    }
}

struct HojaActividad: UIViewControllerRepresentable {
    let elementos: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: elementos, applicationActivities: nil)
    }
    func updateUIViewController(_ c: UIActivityViewController, context: Context) {}
}
