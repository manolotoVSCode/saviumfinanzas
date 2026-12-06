/**
 * Encuadre de una foto de documento: el usuario marca las cuatro esquinas y la imagen se endereza
 * (corrección de perspectiva) a un rectángulo con la proporción del documento.
 */

export interface Punto { x: number; y: number }
/** Esquinas en orden: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda. */
export type Cuadro = [Punto, Punto, Punto, Punto];

/** Matriz 3×3 en fila (h33 = 1). */
export type Homografia = number[];

/** Resuelve A·x = b por eliminación gaussiana con pivoteo parcial. */
function resolver(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((fila, i) => [...fila, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let f = c + 1; f < n; f++) if (Math.abs(m[f][c]) > Math.abs(m[p][c])) p = f;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) throw new Error('Esquinas alineadas: no se puede enderezar');
    for (let f = c + 1; f < n; f++) {
      const k = m[f][c] / m[c][c];
      for (let j = c; j <= n; j++) m[f][j] -= k * m[c][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let f = n - 1; f >= 0; f--) {
    let s = m[f][n];
    for (let j = f + 1; j < n; j++) s -= m[f][j] * x[j];
    x[f] = s / m[f][f];
  }
  return x;
}

/** Homografía que lleva cada punto de `desde` a su par en `hasta`. */
export function homografia(desde: Cuadro, hasta: Cuadro): Homografia {
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = desde[i];
    const { x: u, y: v } = hasta[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return [...resolver(a, b), 1];
}

export function aplicar(h: Homografia, p: Punto): Punto {
  const w = h[6] * p.x + h[7] * p.y + h[8];
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

const dist = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Tamaño de salida. Con proporción fija (ancho/alto del documento) se respeta; si no, se estima por los lados.
 * Si el cuadro está más alto que ancho y la proporción es apaisada, se gira la proporción (documento en vertical).
 */
export function tamanoSalida(c: Cuadro, proporcion: number | null, maxLado = 2000): { ancho: number; alto: number } {
  const anchoMedido = (dist(c[0], c[1]) + dist(c[3], c[2])) / 2;
  const altoMedido = (dist(c[0], c[3]) + dist(c[1], c[2])) / 2;
  let r = anchoMedido / altoMedido;
  if (proporcion) r = (r >= 1) === (proporcion >= 1) ? proporcion : 1 / proporcion;
  const base = Math.min(maxLado, Math.max(anchoMedido, altoMedido));
  return r >= 1
    ? { ancho: Math.round(base), alto: Math.round(base / r) }
    : { ancho: Math.round(base * r), alto: Math.round(base) };
}

/** Endereza `origen` dentro del cuadro a una imagen de `ancho`×`alto` (interpolación bilineal). */
export function enderezar(origen: ImageData, c: Cuadro, ancho: number, alto: number): ImageData {
  const out = new ImageData(ancho, alto);
  filas(origen, out, homografiaSalida(c, ancho, alto), 0, alto);
  return out;
}

/**
 * Igual que `enderezar`, pero por tandas de filas, cediendo el hilo entre tandas para que la pantalla
 * no se congele con fotos grandes (un recorte de 2000 px tarda segundos en un portátil).
 */
export async function enderezarSinBloquear(origen: ImageData, c: Cuadro, ancho: number, alto: number, msPorTanda = 40): Promise<ImageData> {
  const out = new ImageData(ancho, alto);
  const h = homografiaSalida(c, ancho, alto);
  let y = 0;
  while (y < alto) {
    const inicio = performance.now();
    // Al menos una tanda de filas por vuelta, aunque se pase del tiempo.
    do {
      const hasta = Math.min(alto, y + 16);
      filas(origen, out, h, y, hasta);
      y = hasta;
    } while (y < alto && performance.now() - inicio < msPorTanda);
    if (y < alto) await new Promise(r => setTimeout(r, 0));
  }
  return out;
}

/** De la salida al origen: cada píxel busca de dónde viene. */
function homografiaSalida(c: Cuadro, ancho: number, alto: number) {
  const destino: Cuadro = [{ x: 0, y: 0 }, { x: ancho, y: 0 }, { x: ancho, y: alto }, { x: 0, y: alto }];
  return homografia(destino, c);
}

function filas(origen: ImageData, out: ImageData, h: Homografia, desde: number, hasta: number) {
  const ancho = out.width;
  const src = origen.data;
  const W = origen.width;
  const H = origen.height;
  const dst = out.data;
  for (let y = desde; y < hasta; y++) {
    for (let x = 0; x < ancho; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w = h[6] * px + h[7] * py + h[8];
      const sx = (h[0] * px + h[1] * py + h[2]) / w - 0.5;
      const sy = (h[3] * px + h[4] * py + h[5]) / w - 0.5;
      const x0 = Math.max(0, Math.min(W - 1, Math.floor(sx)));
      const y0 = Math.max(0, Math.min(H - 1, Math.floor(sy)));
      const x1 = Math.min(W - 1, x0 + 1);
      const y1 = Math.min(H - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, sx - x0));
      const fy = Math.max(0, Math.min(1, sy - y0));
      const i00 = (y0 * W + x0) * 4, i10 = (y0 * W + x1) * 4, i01 = (y1 * W + x0) * 4, i11 = (y1 * W + x1) * 4;
      const o = (y * ancho + x) * 4;
      for (let k = 0; k < 3; k++) {
        const top = src[i00 + k] * (1 - fx) + src[i10 + k] * fx;
        const bot = src[i01 + k] * (1 - fx) + src[i11 + k] * fx;
        dst[o + k] = top * (1 - fy) + bot * fy;
      }
      dst[o + 3] = 255;
    }
  }
}

/** Cuadro inicial: un margen del 6 % dentro de la imagen. */
export function cuadroInicial(ancho: number, alto: number): Cuadro {
  const mx = ancho * 0.06;
  const my = alto * 0.06;
  return [{ x: mx, y: my }, { x: ancho - mx, y: my }, { x: ancho - mx, y: alto - my }, { x: mx, y: alto - my }];
}

/** Tramo continuo más largo de valores verdaderos: [inicio, fin] o null. */
const tramoMayor = (v: boolean[]): [number, number] | null => {
  let mejor: [number, number] | null = null;
  let ini = -1;
  for (let i = 0; i <= v.length; i++) {
    if (i < v.length && v[i]) { if (ini < 0) ini = i; continue; }
    if (ini >= 0 && (!mejor || i - 1 - ini > mejor[1] - mejor[0])) mejor = [ini, i - 1];
    ini = -1;
  }
  return mejor;
};

/**
 * Busca el documento en una foto (reducida, ~300 px): toma como fondo el color del borde de la foto y se
 * queda con el rectángulo de lo que se distingue de él. Devuelve el cuadro en la escala `escala` (para pasar
 * a la foto grande), o null si no está claro (fondo parecido al documento o foto ya recortada).
 */
export function detectarCuadro(img: { data: Uint8ClampedArray | number[]; width: number; height: number }, escala = 1): Cuadro | null {
  const { data, width: an, height: al } = img;
  if (an < 20 || al < 20) return null;
  const px = (x: number, y: number) => { const k = (y * an + x) * 4; return [data[k], data[k + 1], data[k + 2]]; };
  // Fondo: media del marco exterior de 3 píxeles.
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < al; y++) for (let x = 0; x < an; x++) {
    if (x > 2 && y > 2 && x < an - 3 && y < al - 3) continue;
    const [pr, pg, pb] = px(x, y); r += pr; g += pg; b += pb; n++;
  }
  r /= n; g /= n; b /= n;
  const filas = new Array<number>(al).fill(0);
  const cols = new Array<number>(an).fill(0);
  for (let y = 0; y < al; y++) for (let x = 0; x < an; x++) {
    const [pr, pg, pb] = px(x, y);
    if (Math.abs(pr - r) + Math.abs(pg - g) + Math.abs(pb - b) > 60) { filas[y]++; cols[x]++; }
  }
  const fy = tramoMayor(filas.map(c => c > an * 0.2));
  const fx = tramoMayor(cols.map(c => c > al * 0.2));
  if (!fx || !fy) return null;
  const area = ((fx[1] - fx[0] + 1) * (fy[1] - fy[0] + 1)) / (an * al);
  if (area < 0.12 || area > 0.94) return null;
  const x0 = fx[0] * escala, x1 = (fx[1] + 1) * escala, y0 = fy[0] * escala, y1 = (fy[1] + 1) * escala;
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
}
