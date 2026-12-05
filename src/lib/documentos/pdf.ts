/**
 * PDF mínimo, sin dependencias: hojas carta con la nota de cada documento y sus fotos JPEG.
 * Las fotos apaisadas se ponen a tamaño real (credencial ID-1 o pasaporte ID-3) para que una copia impresa
 * sirva como fotocopia; las verticales (actas, constancias) ocupan su propia hoja.
 */

export interface ImagenPdf {
  /** Bytes de un JPEG. */
  jpeg: Uint8Array;
  ancho: number;
  alto: number;
}

export interface BloquePdf {
  lineas: string[];
  imagenes: ImagenPdf[];
}

const PT_MM = 72 / 25.4;
const HOJA = { ancho: 612, alto: 792 }; // Carta, en puntos.
const MARGEN = 40;
const UTIL = HOJA.ancho - 2 * MARGEN;
const SEP = 14;

/** Ancho en puntos al que se coloca una foto apaisada: tamaño real según su proporción. */
export function anchoReal(img: Pick<ImagenPdf, 'ancho' | 'alto'>): number {
  const r = img.ancho / img.alto;
  if (r >= 1.5) return 85.6 * PT_MM * 1.25; // Credencial, un poco mayor para que se lea bien en pantalla.
  if (r >= 1) return 125 * PT_MM * 1.15; // Página de pasaporte.
  return UTIL;
}

// WinAnsi: Latin-1 coincide en 0xA0-0xFF; algunos signos tipográficos van en 0x80-0x9F.
const WINANSI: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97 };

export function aWinAnsi(texto: string): number[] {
  const out: number[] = [];
  for (const c of texto) {
    const code = c.codePointAt(0)!;
    let b = WINANSI[c] ?? (code < 0x80 || (code >= 0xa0 && code <= 0xff) ? code : 0x3f);
    if (b === 0x09) b = 0x20;
    if (b === 0x28 || b === 0x29 || b === 0x5c) out.push(0x5c); // ( ) \ se escapan.
    if (b < 0x20) continue;
    out.push(b);
  }
  return out;
}

/** Corta una línea para que quepa en `max` caracteres (Helvetica 10 pt: ~0.5 em de media). */
export function partir(linea: string, max: number): string[] {
  if (linea.length <= max) return [linea];
  const res: string[] = [];
  let actual = '';
  for (const palabra of linea.split(' ')) {
    if (!actual) actual = palabra;
    else if ((actual + ' ' + palabra).length <= max) actual += ' ' + palabra;
    else { res.push(actual); actual = palabra; }
    while (actual.length > max) { res.push(actual.slice(0, max)); actual = actual.slice(max); }
  }
  if (actual) res.push(actual);
  return res;
}

interface Pagina { ops: number[][]; imagenes: number[] }

export function crearPdf(bloques: BloquePdf[]): Uint8Array {
  const imagenes: ImagenPdf[] = [];
  const paginas: Pagina[] = [];
  let pagina: Pagina | null = null;
  let y = 0;

  const ascii = (s: string) => Array.from(s, c => c.charCodeAt(0));
  const nueva = () => { pagina = { ops: [], imagenes: [] }; paginas.push(pagina); y = HOJA.alto - MARGEN; };
  const texto = (s: string, tam: number, negrita: boolean) => {
    if (!pagina || y - tam < MARGEN) nueva();
    y -= tam + 4;
    pagina!.ops.push([...ascii(`BT /${negrita ? 'F2' : 'F1'} ${tam} Tf ${MARGEN} ${y.toFixed(1)} Td (`), ...aWinAnsi(s), ...ascii(') Tj ET\n')]);
  };
  const imagen = (img: ImagenPdf, propiaHoja: boolean) => {
    let w = anchoReal(img);
    let h = (w * img.alto) / img.ancho;
    const maxAlto = HOJA.alto - 2 * MARGEN;
    if (h > maxAlto) { h = maxAlto; w = (h * img.ancho) / img.alto; }
    if (!pagina || propiaHoja || y - h < MARGEN) nueva();
    y -= h;
    const x = MARGEN + (UTIL - w) / 2;
    const n = imagenes.push(img);
    pagina!.imagenes.push(n);
    pagina!.ops.push(ascii(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${n} Do Q\n`));
    y -= SEP;
  };

  bloques.forEach((b, i) => {
    if (i > 0) { if (pagina && y > MARGEN + 120) y -= 2 * SEP; else nueva(); }
    b.lineas.forEach((l, j) => {
      for (const parte of partir(l, 95)) texto(parte, j === 0 ? 13 : 10, j === 0);
    });
    y -= SEP / 2;
    b.imagenes.forEach(img => imagen(img, img.alto > img.ancho && !!pagina && y < HOJA.alto - MARGEN - 140));
  });
  if (paginas.length === 0) nueva();

  // Objetos: 1 catálogo, 2 páginas, 3-4 fuentes, luego imágenes, luego (página, contenido) por hoja.
  const partes: Uint8Array[] = [];
  const offsets: number[] = [];
  let largo = 0;
  const enc = new TextEncoder();
  const poner = (u: Uint8Array) => { partes.push(u); largo += u.length; };
  const objeto = (n: number, cuerpo: (Uint8Array | string)[]) => {
    offsets[n] = largo;
    poner(enc.encode(`${n} 0 obj\n`));
    cuerpo.forEach(c => poner(typeof c === 'string' ? enc.encode(c) : c));
    poner(enc.encode('\nendobj\n'));
  };

  const primeraImagen = 5;
  const primeraPagina = primeraImagen + imagenes.length;
  const idsPaginas = paginas.map((_, i) => primeraPagina + 2 * i);

  poner(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // %PDF-1.4 + binario
  objeto(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  objeto(2, [`<< /Type /Pages /Count ${paginas.length} /Kids [${idsPaginas.map(n => `${n} 0 R`).join(' ')}] >>`]);
  objeto(3, ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']);
  objeto(4, ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']);
  imagenes.forEach((img, i) => {
    objeto(primeraImagen + i, [
      `<< /Type /XObject /Subtype /Image /Width ${img.ancho} /Height ${img.alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpeg.length} >>\nstream\n`,
      img.jpeg,
      '\nendstream',
    ]);
  });
  paginas.forEach((p, i) => {
    const contenido = new Uint8Array(p.ops.flat());
    const xobj = p.imagenes.map(n => `/Im${n} ${primeraImagen + n - 1} 0 R`).join(' ');
    objeto(idsPaginas[i], [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${HOJA.ancho} ${HOJA.alto}] /Contents ${idsPaginas[i] + 1} 0 R `
        + `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xobj} >> >> >>`,
    ]);
    objeto(idsPaginas[i] + 1, [`<< /Length ${contenido.length} >>\nstream\n`, contenido, '\nendstream']);
  });

  const total = primeraPagina + 2 * paginas.length;
  const xref = largo;
  let tabla = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let n = 1; n < total; n++) tabla += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
  poner(enc.encode(`${tabla}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));

  const out = new Uint8Array(largo);
  let pos = 0;
  for (const p of partes) { out.set(p, pos); pos += p.length; }
  return out;
}
