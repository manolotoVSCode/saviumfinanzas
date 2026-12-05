import Foundation
import Testing
@testable import SaviumCore

@Suite("Documentos de la familia")
struct DocumentosTests {
    let cal: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "America/Mexico_City")!; return c }()
    var hoy: Date { cal.date(from: DateComponents(year: 2026, month: 12, day: 5, hour: 10))! }

    let ana = Persona(id: "a", nombre: "Ana Pérez", parentesco: "hija", nacimiento: "2015-03-11", tipoSangre: "O+", orden: 1)
    let yo = Persona(id: "y", nombre: "Juan Pérez", parentesco: "yo", nacimiento: "1980-01-02", tipoSangre: "A-", orden: 0)

    @Test("lee la fila de Supabase; un tipo desconocido cuenta como Otro")
    func decodifica() throws {
        let json = """
        [{"id":"1","persona_id":"a","tipo":"pasaporte","nombre":null,"numero":"G123","pais":"México","emitido":"2020-01-01",
          "vence":"2030-03-11","datos":[{"etiqueta":"Tipo","valor":"B1"}],"notas":null,"archivos":["u/1/x.jpg"],"fijado":true},
         {"id":"2","persona_id":"a","tipo":"algo_nuevo","nombre":"Raro","numero":null,"pais":null,"emitido":null,"vence":null,
          "datos":[],"notas":null,"archivos":[],"fijado":false}]
        """
        let docs = try JSONDecoder().decode([Documento].self, from: Data(json.utf8))
        #expect(docs[0].tipo == .pasaporte && docs[0].fijado && docs[0].datos.count == 1)
        #expect(docs[1].tipo == .otro && docs[1].titulo == "Raro")
        let p = try JSONDecoder().decode(Persona.self, from: Data(#"{"id":"a","nombre":"Ana Pérez","parentesco":"hija","nacimiento":null,"tipo_sangre":"AB+","orden":2}"#.utf8))
        #expect(p.tipoSangre == "AB+" && p.iniciales == "AP" && p.nombreCorto == "Ana")
    }

    @Test("vigencia según los días de aviso de cada tipo")
    func vigencia() {
        let pas = { (v: String?) in Documento(id: "p", personaId: "a", tipo: .pasaporte, vence: v) }
        #expect(Documentos.vigencia(pas(nil), now: hoy, calendario: cal) == .sinFecha)
        #expect(Documentos.vigencia(pas("2026-12-04"), now: hoy, calendario: cal) == .vencido)
        #expect(Documentos.vigencia(pas("2026-12-05"), now: hoy, calendario: cal) == .porVencer)
        #expect(Documentos.vigencia(pas("2027-08-31"), now: hoy, calendario: cal) == .porVencer)   // 269 días
        #expect(Documentos.vigencia(pas("2028-01-01"), now: hoy, calendario: cal) == .vigente)
        #expect(Documentos.textoVigencia("2026-12-05", now: hoy, calendario: cal) == "vence hoy")
        #expect(Documentos.textoVigencia("2026-12-06", now: hoy, calendario: cal) == "vence en 1 día")
        #expect(Documentos.textoVigencia("2026-11-23", now: hoy, calendario: cal) == "venció hace 12 días")
        #expect(Documentos.textoVigencia("2030-03-11", now: hoy, calendario: cal) == "vence en 3 años")
    }

    @Test("nota de uno: nacimiento solo en identidad y viajes, sangre solo en salud")
    func notaUno() {
        let pas = Documento(id: "1", personaId: "a", tipo: .pasaporte, numero: " G123 ", pais: "México", vence: "2030-03-11")
        #expect(Documentos.textoNota([pas], personas: [ana]) ==
            "Pasaporte — Ana Pérez\nNúmero de pasaporte: G123\nPaís: México\nFecha de nacimiento: 11 mar 2015\nVencimiento: 11 mar 2030")
        let banco = Documento(id: "2", personaId: "a", tipo: .cuenta_bancaria, nombre: "BBVA nómina", numero: "0123",
                              datos: [.init(etiqueta: "CLABE", valor: "0121"), .init(etiqueta: "IBAN", valor: " ")])
        #expect(Documentos.textoNota([banco], personas: [ana]) == "BBVA nómina — Ana Pérez\nNúmero de cuenta: 0123\nCLABE: 0121")
        let seguro = Documento(id: "3", personaId: "a", tipo: .seguro_medico, numero: "P9")
        #expect(Documentos.textoNota([seguro], personas: [ana]) == "Seguro médico — Ana Pérez\nNúmero de póliza: P9\nTipo de sangre: O+")
    }

    @Test("nota de varios: agrupada por persona en el orden de la familia")
    func notaVarios() {
        let docs = [
            Documento(id: "1", personaId: "a", tipo: .curp, numero: "CURPA"),
            Documento(id: "2", personaId: "y", tipo: .pasaporte, numero: "P1"),
            Documento(id: "3", personaId: "a", tipo: .seguro_medico, numero: "S1"),
        ]
        #expect(Documentos.textoNota(docs, personas: [yo, ana]) == """
        Juan Pérez
        Fecha de nacimiento: 2 ene 1980

        Pasaporte
        Número de pasaporte: P1


        Ana Pérez
        Tipo de sangre: O+

        CURP
        CURP: CURPA

        Seguro médico
        Número de póliza: S1
        """)
    }

    @Test("búsqueda por palabra sin acentos, por número sin espacios y por país")
    func buscar() {
        let docs = [
            Documento(id: "1", personaId: "a", tipo: .dni, numero: "1234 5678-Z", pais: "España"),
            Documento(id: "2", personaId: "y", tipo: .pasaporte, numero: "G1", pais: "México"),
            Documento(id: "3", personaId: "y", tipo: .cuenta_bancaria, nombre: "BBVA", datos: [.init(etiqueta: "CLABE", valor: "0121 8000")]),
        ]
        let ids = { (t: String, p: String?) in Documentos.filtrar(docs, personas: [yo, ana], texto: t, pais: p).map(\.id) }
        #expect(ids("", nil) == ["1", "2", "3"])
        #expect(ids("espana", nil) == ["1"])
        #expect(ids("12345678z", nil) == ["1"])
        #expect(ids("juan pasaporte", nil) == ["2"])
        #expect(ids("01218000", nil) == ["3"])
        #expect(ids("", "mexico") == ["2"])
        #expect(Documentos.paises(docs + [Documento(id: "4", personaId: "a", tipo: .otro, pais: "españa ")]) == ["España", "México"])
    }

    @Test("agrupa por categoría con los fijados primero")
    func grupos() {
        let docs = [
            Documento(id: "1", personaId: "a", tipo: .curp),
            Documento(id: "2", personaId: "a", tipo: .ine),
            Documento(id: "3", personaId: "a", tipo: .pasaporte, fijado: true),
        ]
        let g = Documentos.porCategoria(docs)
        #expect(g.map(\.categoria) == [.identidad, .oficial])
        #expect(g[0].documentos.map(\.id) == ["3", "2"])
        #expect(TipoDocumento.allCases.allSatisfy { CategoriaDocumento.allCases.contains($0.categoria) })
    }
}
