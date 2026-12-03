import AppIntents

/// «Apuntar gasto»: abre Savium con la hoja de nuevo movimiento. Se compila en la app y en la extensión
/// de widgets (botón del widget y control del Centro de control); `perform` siempre corre en la app.
struct ApuntarGastoIntent: AppIntent {
    static let title: LocalizedStringResource = "Apuntar gasto"
    static let description = IntentDescription("Abre Savium con la hoja para apuntar un gasto o un ingreso.")
    static let openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        #if !WIDGET
        Atajos.compartidos.apuntar = true
        #endif
        return .result()
    }
}
