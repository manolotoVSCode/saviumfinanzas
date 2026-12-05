import Testing
@testable import SaviumCore

@Suite("Formato")
struct FormatoTests {
    @Test("importe con separador de miles y código de divisa")
    func importe() {
        #expect(Formato.importe(1234.5, "MXN") == "1,234.50 MXN")
        #expect(Formato.importe(-0.004, "USD") == "-0.00 USD")
    }

    @Test("cifras resumen sin centavos, redondeadas como Intl en-US de la web")
    func importeRedondo() {
        #expect(Formato.importeRedondo(435628.45, "MXN") == "435,628 MXN")
        #expect(Formato.importeRedondo(-1234.5, "EUR") == "-1,235 EUR")
        #expect(Formato.importeRedondo(2.5, "USD") == "3 USD")
    }

    @Test("porcentajes y cifras sueltas en el mismo formato que los importes, sin depender del idioma del iPhone")
    func lectura() {
        #expect(Formato.porcentaje(0.256) == "26%")
        #expect(Formato.cifra(1234.56, decimales: 0...1) == "1,234.6")
        #expect(Formato.cifra(12345) == "12,345")
    }

    @Test("al escribir: sin miles, coma o punto como decimal, hasta dos decimales")
    func parsear() {
        #expect(Formato.parsearImporte("12.5") == 12.5)
        #expect(Formato.parsearImporte("12,5") == 12.5)
        #expect(Formato.parsearImporte("1234,56") == 1234.56)
        #expect(Formato.parsearImporte(",5") == 0.5)
        #expect(Formato.parsearImporte("12.") == 12)
        #expect(Formato.parsearImporte(" 45 ") == 45)
        // Con miles o con tres decimales es ambiguo: no se adivina.
        #expect(Formato.parsearImporte("1,234.50") == nil)
        #expect(Formato.parsearImporte("1.234,50") == nil)
        #expect(Formato.parsearImporte("1.234") == nil)
        #expect(Formato.parsearImporte("1 234") == nil)
        #expect(Formato.parsearImporte("") == nil)
        #expect(Formato.parsearImporte("abc") == nil)
        #expect(Formato.parsearImporte("-5") == nil)
    }

    @Test("el campo de importe se limpia mientras se escribe")
    func limpiar() {
        // Pegado con miles: el último separador es el decimal y los demás se quitan.
        #expect(Formato.limpiarEntrada("1,234.50") == "1234.50")
        #expect(Formato.limpiarEntrada("1.234,5") == "1234,5")
        // Escribiendo: un segundo separador al final no se acepta y no pasa de dos decimales.
        #expect(Formato.limpiarEntrada("12,3.") == "12,3")
        #expect(Formato.limpiarEntrada("12,345") == "12,34")
        #expect(Formato.limpiarEntrada("45,6") == "45,6")
        #expect(Formato.limpiarEntrada("$ 1 200") == "1200")
        #expect(Formato.limpiarEntrada("") == "")
    }

    @Test("en la búsqueda también vale el importe tal como lo muestra la app")
    func busqueda() {
        #expect(Formato.parsearBusqueda("1,234.50") == 1234.5)
        #expect(Formato.parsearBusqueda("1,234") == 1234)
        #expect(Formato.parsearBusqueda("12,5") == 12.5)
        #expect(Formato.parsearBusqueda("1234.5") == 1234.5)
        #expect(Formato.parsearBusqueda("1.234,50") == nil)
        #expect(Formato.parsearBusqueda("pan") == nil)
    }
}
