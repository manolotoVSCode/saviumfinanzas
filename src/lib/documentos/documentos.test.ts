import { describe, expect, it } from 'vitest';
import { aplicar, Cuadro, cuadroInicial, detectarCuadro, enderezar, enderezarSinBloquear, homografia, tamanoSalida } from './encuadre';
import { lineasNota, nombreArchivo, textoNota } from './nota';
import { filtrarDocumentos, paisesDe } from './buscar';
import { aWinAnsi, crearPdf, partir } from './pdf';
import { CATEGORIAS, categoriaDe, Documento, ORDEN_TIPOS, Persona } from './tipos';
import { diasParaVencer, documentosPorAtender, estadoVigencia, textoVigencia } from './vigencia';

const persona: Persona = { id: 'p1', nombre: 'Ana Pérez', parentesco: 'hija', nacimiento: '2015-06-01', tipo_sangre: null, orden: 0 };
const doc = (x: Partial<Documento>): Documento => ({
  id: 'd1', persona_id: 'p1', tipo: 'pasaporte', nombre: null, numero: 'G00000000', pais: 'México', emitido: '2020-03-12',
  vence: '2030-03-11', datos: [], notas: 'Guardado en la caja', archivos: [], fijado: false, created_at: '', ...x,
});
const HOY = new Date(2026, 11, 5);

describe('vigencia', () => {
  it('cuenta días con el día del vencimiento como 0', () => {
    expect(diasParaVencer('2026-12-05', HOY)).toBe(0);
    expect(diasParaVencer('2026-12-04', HOY)).toBe(-1);
    expect(diasParaVencer('2027-01-04', HOY)).toBe(30);
  });

  it('el pasaporte avisa con 9 meses porque muchos países piden 6 de vigencia', () => {
    expect(estadoVigencia(doc({ vence: '2027-08-01' }), HOY)).toBe('por_vencer');
    expect(estadoVigencia(doc({ vence: '2028-01-01' }), HOY)).toBe('vigente');
    expect(estadoVigencia(doc({ vence: '2026-11-30' }), HOY)).toBe('vencido');
    expect(estadoVigencia(doc({ vence: null }), HOY)).toBe('sin_fecha');
  });

  it('un documento sin aviso (CURP) nunca está por vencer, solo vencido', () => {
    expect(estadoVigencia(doc({ tipo: 'curp', vence: '2026-12-10' }), HOY)).toBe('vigente');
  });

  it('ordena lo que pide atención por fecha', () => {
    const lista = [doc({ id: 'a', vence: '2027-05-01' }), doc({ id: 'b', vence: '2026-01-01' }), doc({ id: 'c', vence: '2035-01-01' })];
    expect(documentosPorAtender(lista, HOY).map(d => d.id)).toEqual(['b', 'a']);
  });

  it('describe el plazo en palabras', () => {
    expect(textoVigencia('2026-12-05', HOY)).toBe('vence hoy');
    expect(textoVigencia('2026-12-06', HOY)).toBe('vence en 1 día');
    expect(textoVigencia('2027-06-05', HOY)).toBe('vence en 6 meses');
    expect(textoVigencia('2026-11-23', HOY)).toBe('venció hace 12 días');
  });
});

describe('nota', () => {
  it('una cuenta bancaria no lleva la fecha de nacimiento; un pasaporte sí', () => {
    const cuenta = doc({ tipo: 'cuenta_bancaria', nombre: 'Banco nómina', numero: '0123456789', datos: [{ etiqueta: 'CLABE', valor: '000000000000000000' }] });
    const texto = lineasNota(cuenta, persona).join('\n');
    expect(texto).not.toContain('nacimiento');
    expect(texto).toContain('CLABE: 000000000000000000');
    expect(lineasNota(doc({}), persona).join('\n')).toContain('Fecha de nacimiento');
  });

  it('cada tipo está en una sola familia', () => {
    for (const t of ORDEN_TIPOS) expect(Object.values(CATEGORIAS).filter(c => c.tipos.includes(t))).toHaveLength(1);
    expect(categoriaDe('cuenta_bancaria')).toBe('banca');
  });

  it('el tipo de sangre solo va en documentos de salud', () => {
    const conSangre = { ...persona, tipo_sangre: 'O-' as const };
    expect(lineasNota(doc({}), conSangre).join('\n')).not.toContain('sangre');
    expect(lineasNota(doc({ tipo: 'seguro_medico' }), conSangre)).toContain('Tipo de sangre: O-');
  });

  it('lleva número, datos extra, país, nacimiento y fechas; las notas solo si se piden', () => {
    const d = doc({ datos: [{ etiqueta: 'Libro', valor: '123' }, { etiqueta: 'Vacío', valor: ' ' }] });
    expect(lineasNota(d, persona)).toEqual([
      'Pasaporte — Ana Pérez',
      'Número de pasaporte: G00000000',
      'Libro: 123',
      'País: México',
      'Fecha de nacimiento: 1 jun 2015',
      'Expedición: 12 mar 2020',
      'Vencimiento: 11 mar 2030',
    ]);
    expect(lineasNota(d, persona, { notas: true }).slice(-2)).toEqual(['', 'Guardado en la caja']);
  });

  it('agrupa por persona en el orden de la familia; una cuenta no trae nacimiento', () => {
    const otra: Persona = { ...persona, id: 'p0', nombre: 'Luis Pérez', nacimiento: '1980-01-02', orden: 0 };
    const cuenta = doc({ id: 'c', persona_id: 'p0', tipo: 'cuenta_bancaria', nombre: 'Banco', numero: '123', pais: null, emitido: null, vence: null });
    const texto = textoNota([doc({}), cuenta], [otra, persona]);
    expect(texto.split('\n\n\n').map(g => g.split('\n')[0])).toEqual(['Luis Pérez', 'Ana Pérez']);
    expect(texto).not.toContain('2 ene 1980');
    expect(texto).toContain('Banco\nNúmero de cuenta: 123');
  });

  it('separa varios documentos y nombra el archivo sin acentos', () => {
    const texto = textoNota([doc({}), doc({ id: 'd2', tipo: 'visa', numero: null })], [persona]);
    expect(texto.split('\n\n')).toEqual([
      'Ana Pérez\nFecha de nacimiento: 1 jun 2015',
      'Pasaporte\nNúmero de pasaporte: G00000000\nPaís: México\nExpedición: 12 mar 2020\nVencimiento: 11 mar 2030',
      'Visa\nPaís: México\nExpedición: 12 mar 2020\nVencimiento: 11 mar 2030',
    ]);
    expect(nombreArchivo([doc({})], [persona])).toBe('Pasaporte - Ana Perez.pdf');
    expect(nombreArchivo([doc({}), doc({ id: 'd2' })], [persona])).toBe('Documentos (2).pdf');
  });
});

describe('encuadre', () => {
  it('por tandas da lo mismo que de una vez', async () => {
    class ImageDataFalsa { data: Uint8ClampedArray; constructor(public width: number, public height: number) { this.data = new Uint8ClampedArray(width * height * 4); } }
    (globalThis as unknown as { ImageData: unknown }).ImageData = ImageDataFalsa;
    const W = 40, H = 30;
    const data = new Uint8ClampedArray(W * H * 4).map((_, i) => (i * 37) % 256);
    const src = { width: W, height: H, data } as ImageData;
    const c: Cuadro = [{ x: 3, y: 2 }, { x: 36, y: 4 }, { x: 35, y: 27 }, { x: 2, y: 25 }];
    const a = enderezar(src, c, 33, 50);
    const b = await enderezarSinBloquear(src, c, 33, 50, 0);
    expect(Array.from(b.data)).toEqual(Array.from(a.data));
  });

  const cuadro: Cuadro = [{ x: 10, y: 20 }, { x: 300, y: 5 }, { x: 320, y: 210 }, { x: 0, y: 190 }];

  it('la homografía lleva cada esquina a su destino', () => {
    const destino: Cuadro = [{ x: 0, y: 0 }, { x: 856, y: 0 }, { x: 856, y: 540 }, { x: 0, y: 540 }];
    const h = homografia(cuadro, destino);
    cuadro.forEach((p, i) => {
      const q = aplicar(h, p);
      expect(q.x).toBeCloseTo(destino[i].x, 6);
      expect(q.y).toBeCloseTo(destino[i].y, 6);
    });
  });

  it('respeta la proporción del documento y la gira si la foto está en vertical', () => {
    // Lados medidos: ~305.5 de ancho; el alto sale de la proporción ID-1.
    expect(tamanoSalida(cuadro, 85.6 / 53.98)).toEqual({ ancho: 306, alto: 193 });
    const vertical: Cuadro = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 300 }, { x: 0, y: 300 }];
    const t = tamanoSalida(vertical, 85.6 / 53.98);
    expect(t.alto).toBe(300);
    expect(t.ancho / t.alto).toBeCloseTo(53.98 / 85.6, 2);
    expect(tamanoSalida(vertical, null)).toEqual({ ancho: 200, alto: 300 });
  });

  it('endereza: un recorte exacto copia los píxeles', () => {
    class ImageDataFalsa { data: Uint8ClampedArray; constructor(public width: number, public height: number) { this.data = new Uint8ClampedArray(width * height * 4); } }
    (globalThis as unknown as { ImageData: unknown }).ImageData = ImageDataFalsa;
    const src = new ImageDataFalsa(4, 4) as unknown as ImageData;
    for (let i = 0; i < 16; i++) src.data.set([i * 10, 0, 0, 255], i * 4);
    const out = enderezar(src, [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 3 }, { x: 1, y: 3 }], 2, 2);
    expect([out.data[0], out.data[4], out.data[8], out.data[12]]).toEqual([50, 60, 90, 100]);
  });

  it('el cuadro inicial deja margen', () => {
    expect(cuadroInicial(100, 50)[2]).toEqual({ x: 94, y: 47 });
  });
});

describe('pdf', () => {
  it('codifica acentos en WinAnsi y escapa paréntesis', () => {
    expect(aWinAnsi('Pérez (MX) — ñ')).toEqual([0x50, 0xe9, 0x72, 0x65, 0x7a, 0x20, 0x5c, 0x28, 0x4d, 0x58, 0x5c, 0x29, 0x20, 0x97, 0x20, 0xf1]);
    expect(aWinAnsi('漢')).toEqual([0x3f]);
  });

  it('parte líneas largas por palabras', () => {
    expect(partir('uno dos tres cuatro', 8)).toEqual(['uno dos', 'tres', 'cuatro']);
    expect(partir('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('arma un PDF con xref coherente', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = crearPdf([{ lineas: ['Pasaporte — Ana', 'Número: 1'], imagenes: [{ jpeg, ancho: 856, alto: 540 }, { jpeg, ancho: 600, alto: 800 }] }]);
    const texto = new TextDecoder('latin1').decode(pdf);
    expect(texto.startsWith('%PDF-1.4')).toBe(true);
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true);
    const inicioXref = Number(texto.match(/startxref\n(\d+)/)![1]);
    expect(texto.slice(inicioXref, inicioXref + 4)).toBe('xref');
    // Cada entrada del xref apunta al inicio de su objeto.
    const entradas = [...texto.slice(inicioXref).matchAll(/(\d{10}) 00000 n/g)].map(m => Number(m[1]));
    entradas.forEach((off, i) => expect(texto.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
    expect(texto).toContain('/Count 2'); // La foto vertical va en su propia hoja.
  });
});

describe('buscar', () => {
  const docs = [
    doc({ id: '1', tipo: 'pasaporte', pais: 'España', numero: 'XAA 000 000' }),
    doc({ id: '2', tipo: 'curp', pais: 'México', numero: 'AAAA000000', notas: null }),
    doc({ id: '3', tipo: 'cuenta_bancaria', nombre: 'Banco nómina', pais: 'mexico', numero: '123', datos: [{ etiqueta: 'CLABE', valor: '999' }], notas: null }),
  ];
  const ids = (r: Documento[]) => r.map(d => d.id);

  it('por palabra, sin acentos ni mayúsculas, y por nombre de la persona', () => {
    expect(ids(filtrarDocumentos(docs, [persona], 'nomina', null))).toEqual(['3']);
    expect(ids(filtrarDocumentos(docs, [persona], 'clabe', null))).toEqual(['3']);
    expect(ids(filtrarDocumentos(docs, [persona], 'ana curp', null))).toEqual(['2']);
    expect(ids(filtrarDocumentos(docs, [persona], 'xaa000', null))).toEqual(['1']);
    expect(ids(filtrarDocumentos(docs, [persona], '', null))).toEqual(['1', '2', '3']);
  });

  it('por país, igual con o sin acento', () => {
    expect(paisesDe(docs)).toEqual(['España', 'México']);
    expect(ids(filtrarDocumentos(docs, [persona], '', 'México'))).toEqual(['2', '3']);
    expect(ids(filtrarDocumentos(docs, [persona], 'banco', 'España'))).toEqual([]);
  });
});

describe('detectarCuadro', () => {
  const foto = (an: number, al: number, rect: [number, number, number, number] | null) => {
    const data = new Uint8ClampedArray(an * al * 4);
    for (let y = 0; y < al; y++) for (let x = 0; x < an; x++) {
      const dentro = rect && x >= rect[0] && x < rect[2] && y >= rect[1] && y < rect[3];
      const k = (y * an + x) * 4;
      data[k] = dentro ? 230 : 40; data[k + 1] = dentro ? 230 : 60; data[k + 2] = dentro ? 220 : 50; data[k + 3] = 255;
    }
    return { data, width: an, height: al };
  };
  it('encuentra una tarjeta clara sobre una mesa oscura, en la escala pedida', () => {
    expect(detectarCuadro(foto(200, 150, [40, 30, 160, 110]), 10)).toEqual([
      { x: 400, y: 300 }, { x: 1600, y: 300 }, { x: 1600, y: 1100 }, { x: 400, y: 1100 },
    ]);
  });
  it('sin documento distinguible (todo fondo) o ya recortada (casi toda la foto) no propone nada', () => {
    expect(detectarCuadro(foto(200, 150, null))).toBeNull();
    expect(detectarCuadro(foto(200, 150, [1, 1, 199, 149]))).toBeNull();
  });
});
