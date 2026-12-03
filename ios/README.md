# Savium para iPhone

App nativa (SwiftUI, iOS 26). Lee y escribe en el mismo Supabase que la web.

- Generar el proyecto: `cd ios && xcodegen generate` (el `.xcodeproj` no se versiona).
- Tests de la lógica: `swift test --package-path ios/SaviumCore` (leen `shared/fixtures`).
- Compilar: `xcodebuild -project ios/Savium.xcodeproj -scheme Savium -destination 'generic/platform=iOS Simulator' build`.
- Diseño: `docs/superpowers/specs/2026-10-06-app-ios-nativa-design.md`.
- Extensión `SaviumWidgets` (widgets «Próximos pagos» y «Apuntar», y control del Centro de control): comparte con la app `Compartido/` y el grupo de apps `group.com.manoloto.savium`. Los widgets nunca muestran importes. Al archivar para la App Store con `-allowProvisioningUpdates`, si la firma falla por el grupo de apps, se da de alta en developer.apple.com (Identifiers → App Groups) y se vuelve a archivar.
- Alcance de la 2.0: `docs/superpowers/specs/2026-12-03-app-2-0-design.md`.
