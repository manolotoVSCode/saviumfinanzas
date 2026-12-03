import SwiftUI

/// Pantalla que tapa toda la app cuando hay una versión más nueva en la App Store. No tiene salida: solo «Actualizar».
struct ActualizarView: View {
    let comprobador: ComprobadorVersion
    @Environment(\.openURL) private var abrir

    var body: some View {
        VStack(spacing: 22) {
            Spacer()
            CuboSavium(lado: 88)
            VStack(spacing: 10) {
                Text("Actualiza Savium").font(.title.bold())
                Text("Hay una versión nueva en la App Store. Para seguir usando la app, actualízala.")
                    .font(.body).foregroundStyle(.secondary).multilineTextAlignment(.center)
                if let p = comprobador.publicada {
                    Text("Tienes la \(comprobador.instalada) · la nueva es la \(p)")
                        .font(.footnote.monospacedDigit()).foregroundStyle(.tertiary)
                }
            }
            .padding(.horizontal, 32)
            Spacer()
            Button {
                abrir(comprobador.url)
            } label: {
                Text("Actualizar").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 6)
            }
            .buttonStyle(.glassProminent)
            .tint(Color(red: 0x23 / 255, green: 0x90 / 255, blue: 0x05 / 255))
            .padding(.horizontal, 32)
            .padding(.bottom, 24)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.background)
        .interactiveDismissDisabled()
    }
}
