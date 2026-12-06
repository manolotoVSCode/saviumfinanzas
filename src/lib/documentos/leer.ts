import type { TipoDocumento } from './tipos';
import { curpValida, letraDniCorrecta } from './revisar';

/**
 * Lo que se puede sacar del texto leído en la foto de un documento. La franja de abajo del pasaporte
 * y de las tarjetas (MRZ, norma ICAO 9303) trae número, fechas y país con dígitos de control: si cuadran,
 * el dato es fiable. Sin franja, solo se buscan números con formato propio (CURP, DNI, clave de elector).
 */
export interface Lectura {
  numero?: string;
  vence?: string;
  nacimiento?: string;
  pais?: string;
  /** Datos extra con la etiqueta que usa el tipo (p. ej. «Número de soporte»). */
  datos?: { etiqueta: string; valor: string }[];
  /** true si viene de la franja con los dígitos de control correctos. */
  fiable: boolean;
}

const PAISES: Record<string, string> = { ESP: 'España', MEX: 'México', USA: 'Estados Unidos', CAN: 'Canadá', D: 'Alemania', FRA: 'Francia', ITA: 'Italia', PRT: 'Portugal', GBR: 'Reino Unido', ARG: 'Argentina', COL: 'Colombia', CHL: 'Chile', PER: 'Perú' };

const valor = (c: string) => (c === '<' ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);

/** Dígito de control ICAO: pesos 7, 3, 1. */
export const digitoControl = (s: string) => [...s].reduce((t, c, i) => t + valor(c) * [7, 3, 1][i % 3], 0) % 10;

const cuadra = (campo: string, control: string) => /\d/.test(control) && digitoControl(campo) === Number(control);

/** AAMMDD → AAAA-MM-DD. Nacimiento: si el año queda en el futuro, es del siglo pasado. Vencimiento: siempre 20xx. */
const fecha = (aammdd: string, clase: 'nacimiento' | 'vence', hoy: Date): string | undefined => {
  if (!/^\d{6}$/.test(aammdd)) return undefined;
  const aa = Number(aammdd.slice(0, 2));
  const siglo = clase === 'vence' ? 2000 : aa + 2000 > hoy.getFullYear() ? 1900 : 2000;
  const mm = aammdd.slice(2, 4), dd = aammdd.slice(4, 6);
  if (Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || Number(dd) > 31) return undefined;
  return `${siglo + aa}-${mm}-${dd}`;
};

const sinRelleno = (s: string) => s.replace(/<+/g, ' ').trim();

/** Normaliza un renglón leído: sin espacios, mayúsculas y los errores típicos del lector en la franja. */
const renglonMrz = (linea: string) => linea.toUpperCase().replace(/\s+/g, '').replace(/[«‹([{]/g, '<');

/** Donde la norma solo admite cifras (fechas, dígitos de control) o letras (país), el lector confunde O y 0, I y 1… */
const A_CIFRA: Record<string, string> = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };
const A_LETRA: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '6': 'G', '8': 'B' };
const cifras = (s: string) => s.replace(/[A-Z]/g, c => A_CIFRA[c] ?? c);
const letras = (s: string) => s.replace(/\d/g, c => A_LETRA[c] ?? c);

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';
/** Letras que el lector suele leer como cifra (la Z como 7 o 2…). */
const PARECIDAS: Record<string, string> = { Z: '27', S: '5', B: '8', G: '6', A: '4', T: '7', D: '0', Q: '0', L: '1' };

/** DNI o NIE del campo opcional de la franja; la letra final se recupera si se leyó como una cifra parecida. */
function dniDeFranja(opcional: string): string {
  const m = /^([XYZ]?)([A-Z0-9]{7,8})([A-Z0-9])$/.exec(opcional);
  if (!m) return '';
  const cuerpo = cifras(m[2]);
  if (!/^\d+$/.test(cuerpo) || cuerpo.length + (m[1] ? 1 : 0) !== 8) return '';
  const esperada = LETRAS_DNI[Number(`${m[1] ? 'XYZ'.indexOf(m[1]) : ''}${cuerpo}`) % 23];
  const ok = m[3] === esperada || (/\d/.test(m[3]) && (PARECIDAS[esperada] ?? '').includes(m[3]));
  return ok ? `${m[1]}${cuerpo}${esperada}` : '';
}

/** Busca la franja: 2 renglones de 44 (pasaporte, TD3) o 3 de 30 (tarjetas, TD1). */
export function leerMrz(texto: string, tipo: TipoDocumento, hoy: Date): Lectura | null {
  const lineas = texto.split('\n').map(renglonMrz).filter(l => /^[A-Z0-9<]{28,46}$/.test(l) && l.includes('<'));
  // Pasaporte: el segundo renglón lleva número, nacimiento y vencimiento.
  for (let i = 0; i + 1 < lineas.length; i++) {
    const [l1, l2] = [lineas[i], lineas[i + 1]];
    if (l1[0] !== 'P' || l2.length < 43) continue;
    const num = l2.slice(0, 9), nac = cifras(l2.slice(13, 19)), ven = cifras(l2.slice(21, 27));
    if (!cuadra(num, cifras(l2[9])) || !cuadra(nac, cifras(l2[19])) || !cuadra(ven, cifras(l2[27]))) continue;
    const emisor = sinRelleno(letras(l1.slice(2, 5)));
    return { numero: sinRelleno(num), nacimiento: fecha(nac, 'nacimiento', hoy), vence: fecha(ven, 'vence', hoy), pais: PAISES[emisor] ?? emisor, fiable: true };
  }
  // Tarjeta: renglón 1 tipo, emisor y número; renglón 2 nacimiento y vencimiento.
  for (let i = 0; i + 1 < lineas.length; i++) {
    const [l1, l2] = [lineas[i], lineas[i + 1]];
    if (!/^[ACI]/.test(l1) || l1.length < 30 || l2.length < 30) continue;
    const num = l1.slice(5, 14), nac = cifras(l2.slice(0, 6)), ven = cifras(l2.slice(8, 14));
    if (!cuadra(num, cifras(l1[14])) || !cuadra(nac, cifras(l2[6])) || !cuadra(ven, cifras(l2[14]))) continue;
    const emisor = sinRelleno(letras(l1.slice(2, 5)));
    const opcional = sinRelleno(l1.slice(15, 30));
    const base = { nacimiento: fecha(nac, 'nacimiento', hoy), vence: fecha(ven, 'vence', hoy), pais: PAISES[emisor] ?? emisor, fiable: true };
    // DNI y NIE españoles: el número de la persona va en el campo opcional; el del documento es el soporte.
    if (tipo === 'dni' || tipo === 'nie') {
      // Cifras y letra final; si la letra no cuadra, mejor no proponer el número.
      const dni = dniDeFranja(opcional);
      const soporte = [{ etiqueta: 'Número de soporte', valor: sinRelleno(num) }];
      return letraDniCorrecta(dni) ? { ...base, numero: dni, datos: soporte } : { ...base, datos: soporte };
    }
    return { ...base, numero: sinRelleno(num) };
  }
  return null;
}

/** Sin franja: números con formato propio que se pueden reconocer con seguridad. */
export function leerNumeros(texto: string, tipo: TipoDocumento): Lectura | null {
  const t = texto.toUpperCase();
  const candidatos = (re: RegExp) => [...t.matchAll(re)].map(m => m[0].replace(/[\s-]/g, ''));
  if (tipo === 'curp') {
    const c = candidatos(/\b[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z\d]\d\b/g).find(curpValida);
    return c ? { numero: c, fiable: true } : null;
  }
  if (tipo === 'dni' || tipo === 'nie') {
    const c = candidatos(/\b[XYZ]?\d{7,8}[\s-]?[A-Z]\b/g).find(v => letraDniCorrecta(v));
    return c ? { numero: c, fiable: true } : null;
  }
  if (tipo === 'ine') {
    const c = candidatos(/\b[A-Z]{6}\d{8}[HM]\d{3}\b/g)[0];
    return c ? { numero: c, fiable: false } : null;
  }
  return null;
}

export function leerDocumento(texto: string, tipo: TipoDocumento, hoy: Date): Lectura | null {
  return leerMrz(texto, tipo, hoy) ?? leerNumeros(texto, tipo);
}
