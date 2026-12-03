import AppIntents
import Observation

/// Lo que pide un atajo (Siri, botón de Acción, widget, Centro de control): la app lo atiende al estar desbloqueada.
@Observable @MainActor
final class Atajos {
    static let compartidos = Atajos()
    /// Abrir la hoja «Apuntar» en cuanto se vean las pestañas (tras Face ID si hace falta).
    var apuntar = false
}

struct SaviumAtajos: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: ApuntarGastoIntent(),
                    phrases: ["Apuntar gasto en \(.applicationName)", "Apuntar en \(.applicationName)", "Nuevo gasto en \(.applicationName)"],
                    shortTitle: "Apuntar gasto",
                    systemImageName: "plus.circle.fill")
    }
}
