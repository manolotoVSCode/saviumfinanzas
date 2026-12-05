/**
 * Convierte cada página de un PDF en un canvas con pdf.js (Mozilla), en cualquier navegador.
 * Se carga bajo demanda: pdf.js y su worker solo se descargan al abrir un PDF.
 */

/** Lado mayor con que se dibuja cada página. Una carta a ~200 ppp. */
const LADO = 2200;
/** Más páginas no tienen sentido para un documento de identidad y harían lento el envío. */
export const MAX_PAGINAS = 10;

export async function paginasPdf(archivo: Blob, op: { lado?: number; max?: number } = {}): Promise<{ paginas: HTMLCanvasElement[]; total: number }> {
  const lado = op.lado ?? LADO;
  const [pdfjs, { default: worker }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) });
  const doc = await tarea.promise;
  try {
    const paginas: HTMLCanvasElement[] = [];
    const n = Math.min(doc.numPages, op.max ?? MAX_PAGINAS);
    for (let i = 1; i <= n; i++) {
      const pagina = await doc.getPage(i);
      const base = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({ scale: lado / Math.max(base.width, base.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await pagina.render({ canvasContext: ctx, canvas, viewport }).promise;
      paginas.push(canvas);
    }
    return { paginas, total: doc.numPages };
  } finally {
    await tarea.destroy();
  }
}

/** Número de hojas de un PDF, sin dibujarlas. */
export async function contarPaginas(archivo: Blob): Promise<number> {
  const [pdfjs, { default: worker }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) });
  try {
    return (await tarea.promise).numPages;
  } finally {
    await tarea.destroy();
  }
}
