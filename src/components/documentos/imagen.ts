/** Utilidades de navegador para las fotos de documentos (canvas). */

const LADO_MAXIMO = 3000;
const CALIDAD_JPEG = 0.88;

export const esPdf = (archivo: Blob) => archivo.type === 'application/pdf';

/** Carga una imagen (File o Blob) a un canvas, reducida si pasa de LADO_MAXIMO. Los PDF van por paginasPdf. */
export async function cargarImagen(archivo: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode().catch(() => { throw new Error('No se pudo leer la imagen. Si es HEIC, ábrela en Safari o expórtala como JPEG.'); });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('La imagen está vacía');
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d')!;
    // Un PNG puede tener fondo transparente: sin esto saldría negro en el JPEG.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Gira 90° a la derecha (1) o a la izquierda (-1). */
export function girar(origen: HTMLCanvasElement, sentido: 1 | -1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = origen.height;
  c.height = origen.width;
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((sentido * Math.PI) / 2);
  ctx.drawImage(origen, -origen.width / 2, -origen.height / 2);
  return c;
}

export function aCanvas(datos: ImageData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = datos.width;
  c.height = datos.height;
  c.getContext('2d')!.putImageData(datos, 0, 0);
  return c;
}

export function aJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo crear el JPEG'))), 'image/jpeg', CALIDAD_JPEG));
}

/** Tamaño de un JPEG ya guardado, para el PDF. */
export async function medirJpeg(blob: Blob): Promise<{ ancho: number; alto: number }> {
  const bmp = await createImageBitmap(blob);
  const r = { ancho: bmp.width, alto: bmp.height };
  bmp.close();
  return r;
}

const ANCHO_JPEG = 1600;
const MARGEN_JPEG = 48;

/** Une las fotos de un documento (frente, reverso, páginas) en una sola imagen vertical sobre blanco. */
export async function unirEnJpeg(fotos: Blob[]): Promise<Blob> {
  const bmps = await Promise.all(fotos.map(f => createImageBitmap(f)));
  const util = ANCHO_JPEG - 2 * MARGEN_JPEG;
  const altos = bmps.map(b => Math.round((util * b.height) / b.width));
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO_JPEG;
  canvas.height = altos.reduce((s, h) => s + h, 0) + MARGEN_JPEG * (bmps.length + 1);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let y = MARGEN_JPEG;
  bmps.forEach((b, i) => { ctx.drawImage(b, MARGEN_JPEG, y, util, altos[i]); y += altos[i] + MARGEN_JPEG; b.close(); });
  return aJpeg(canvas);
}
