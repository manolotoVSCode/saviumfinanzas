/**
 * Lectura del texto de una foto en el propio navegador con Tesseract (tesseract.js): la imagen no sale
 * del equipo. La primera vez se descargan el motor y los datos de español e inglés (CDN jsDelivr);
 * después quedan en la caché del navegador.
 */
export async function textoDeFotos(fotos: Blob[]): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['spa', 'eng']);
  try {
    const textos: string[] = [];
    for (const f of fotos.slice(0, 3)) textos.push((await worker.recognize(f)).data.text);
    return textos.join('\n');
  } finally {
    await worker.terminate();
  }
}
