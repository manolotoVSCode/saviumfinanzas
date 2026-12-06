/**
 * Miniaturas ligeras de los archivos de documentos: un JPEG de ~10 KB junto a cada archivo
 * (`<ruta>.mini.jpg`). La lista solo descarga estas, no la foto de 3000 px ni el PDF entero.
 */
import { paginasPdf } from './paginasPdf';

/** Lado mayor de la miniatura: el doble del hueco en pantalla, para pantallas Retina. */
const LADO_MINI = 240;
const CALIDAD_MINI = 0.72;

export const rutaMini = (ruta: string) => `${ruta}.mini.jpg`;

const aJpegMini = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo crear la miniatura'))), 'image/jpeg', CALIDAD_MINI));

/** Miniatura de una foto o de la primera hoja de un PDF. */
export async function crearMini(archivo: Blob): Promise<Blob> {
  if (archivo.type === 'application/pdf') {
    const { paginas } = await paginasPdf(archivo, { lado: LADO_MINI, max: 1 });
    return aJpegMini(paginas[0]);
  }
  const bmp = await createImageBitmap(archivo);
  try {
    const escala = Math.min(1, LADO_MINI / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * escala));
    c.height = Math.max(1, Math.round(bmp.height * escala));
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return aJpegMini(c);
  } finally {
    bmp.close();
  }
}
