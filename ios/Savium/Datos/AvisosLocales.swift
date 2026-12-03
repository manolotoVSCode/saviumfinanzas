import Foundation
import Observation
import SaviumCore
import UserNotifications

/// Avisos de vencimientos y pagos, programados en el propio iPhone tras cada carga real (sin servidor).
/// Solo el titular, solo si los activa en Ajustes, nunca en señuelo; se borran al cerrar sesión o cambiar de modo.
@Observable @MainActor
final class AvisosLocales {
    static let compartidos = AvisosLocales()
    private static let clave = "savium.avisos"
    private static let prefijo = "aviso-"

    private(set) var activos = UserDefaults.standard.bool(forKey: clave)
    /// iOS los tiene denegados: el interruptor lo explica.
    private(set) var denegados = false
    private(set) var programados = 0

    /// Al encenderlo pide permiso (una vez; iOS lo recuerda). Al apagarlo borra lo pendiente.
    func cambiar(_ activar: Bool, datos: DatosStore, app: AppModel) async {
        if activar {
            let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            denegados = !ok
            activos = ok
        } else {
            activos = false
        }
        UserDefaults.standard.set(activos, forKey: Self.clave)
        if activos { await programar(datos: datos, app: app) } else { await borrar() }
    }

    func programar(datos: DatosStore, app: AppModel) async {
        guard activos, !datos.soloLectura, !ModoSenuelo.activo, datos.hayDatos else { return }
        // Tras cada espera se comprueba que la cuenta sigue siendo la misma y que no se entró en el señuelo.
        let mia = datos.generacion
        let vigente = { datos.generacion == mia && !ModoSenuelo.activo }
        let centro = UNUserNotificationCenter.current()
        guard await centro.notificationSettings().authorizationStatus == .authorized else { denegados = true; return }
        denegados = false
        let plan = Avisos.plan(vencimientos: datos.vencimientos, evaluacion: datos.evaluacionVencimientos(),
                               porPagar: datos.porPagar(app, horizonte: 90), now: .now, calendario: .current)
        await borrar(entregadas: false)
        for a in plan {
            guard vigente() else { break }
            let c = UNMutableNotificationContent()
            c.title = a.titulo
            c.body = a.cuerpo
            c.sound = .default
            c.threadIdentifier = a.destino
            c.userInfo = ["destino": a.destino]
            let partes = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: a.fecha)
            try? await centro.add(UNNotificationRequest(identifier: a.id, content: c,
                                                        trigger: UNCalendarNotificationTrigger(dateMatching: partes, repeats: false)))
        }
        // Si cambió la cuenta o se entró en el señuelo mientras tanto, no queda nada de esta programación.
        guard vigente() else { await borrar(); return }
        programados = plan.count
    }

    /// Al cerrar sesión: la preferencia no pasa a otra cuenta que entre en este iPhone.
    func olvidarPreferencia() {
        activos = false
        UserDefaults.standard.removeObject(forKey: Self.clave)
    }

    /// `entregadas`: también las ya mostradas (al cerrar sesión, entrar en señuelo o apagar). Al reprogramar no:
    /// el «Vence en 3 días» de esta mañana sigue en el Centro de notificaciones.
    func borrar(entregadas: Bool = true) async {
        let centro = UNUserNotificationCenter.current()
        let pendientes = await centro.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(Self.prefijo) }
        centro.removePendingNotificationRequests(withIdentifiers: pendientes)
        if entregadas {
            let ya = await centro.deliveredNotifications().map(\.request.identifier).filter { $0.hasPrefix(Self.prefijo) }
            centro.removeDeliveredNotifications(withIdentifiers: ya)
        }
        programados = 0
    }
}
