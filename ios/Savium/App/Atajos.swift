import AppIntents
import Observation

/// Lo que pide un atajo (Siri, botón de Acción, Centro de control): la app lo atiende al estar desbloqueada.
@Observable @MainActor
final class Atajos {
    static let compartidos = Atajos()
    /// Abrir la hoja «Apuntar» en cuanto se vean las pestañas (tras Face ID si hace falta).
    var apuntar = false
}

/// «Apuntar gasto en Savium»: abre la app con la hoja de nuevo movimiento.
struct ApuntarGastoIntent: AppIntent {
    static let title: LocalizedStringResource = "Apuntar gasto"
    static let description = IntentDescription("Abre Savium con la hoja para apuntar un gasto o un ingreso.")
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        Atajos.compartidos.apuntar = true
        return .result()
    }
}

struct SaviumAtajos: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: ApuntarGastoIntent(),
                    phrases: ["Apuntar gasto en \(.applicationName)", "Apuntar en \(.applicationName)", "Nuevo gasto en \(.applicationName)"],
                    shortTitle: "Apuntar gasto",
                    systemImageName: "plus.circle.fill")
    }
}
