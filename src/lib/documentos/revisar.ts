import type { DocumentoNuevo, Persona } from './tipos';

/**
 * Revisión al guardar: avisos sobre lo escrito a mano que no cuadra (letra del DNI, dígito de la CURP,
 * CLABE, IBAN, fechas…). Son avisos, no bloqueos: se puede guardar igualmente.
 */

const limpio = (s: string | null | undefined) => (s ?? '').toUpperCase().replace(/[\s-]/g, '');

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** DNI (8 cifras + letra) o NIE (X/Y/Z + 7 cifras + letra): la letra es el resto entre 23. */
export function letraDniCorrecta(valor: string): boolean | null {
  const v = limpio(valor);
  const m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(v);
  if (!m) return null;
  const n = Number(`${m[1] ? 'XYZ'.indexOf(m[1]) : ''}${m[2]}`);
  return LETRAS_DNI[n % 23] === m[3];
}

const DICC_CURP = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

/** CURP: formato de 18 caracteres y dígito verificador final. */
export function curpValida(valor: string): boolean {
  const v = limpio(valor);
  if (!/^[A-Z][AEIOUX][A-Z]{2}\d{6}[HMX][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d$/.test(v)) return false;
  const suma = [...v.slice(0, 17)].reduce((s, c, i) => s + DICC_CURP.indexOf(c) * (18 - i), 0);
  return (10 - (suma % 10)) % 10 === Number(v[17]);
}

/** Fecha de nacimiento que lleva la CURP (AAMMDD; el carácter 17 dice el siglo: cifra = 1900, letra = 2000). */
export function nacimientoCurp(valor: string): string | null {
  const v = limpio(valor);
  if (v.length !== 18) return null;
  const siglo = /\d/.test(v[16]) ? '19' : '20';
  return `${siglo}${v.slice(4, 6)}-${v.slice(6, 8)}-${v.slice(8, 10)}`;
}

export const rfcValido = (valor: string) => /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/.test(limpio(valor));

/** CLABE: 18 cifras y dígito de control con pesos 3, 7, 1. */
export function clabeValida(valor: string): boolean {
  const v = limpio(valor);
  if (!/^\d{18}$/.test(v)) return false;
  const pesos = [3, 7, 1];
  const suma = [...v.slice(0, 17)].reduce((s, c, i) => s + ((Number(c) * pesos[i % 3]) % 10), 0);
  return (10 - (suma % 10)) % 10 === Number(v[17]);
}

/** IBAN: módulo 97 = 1. */
export function ibanValido(valor: string): boolean {
  const v = limpio(valor);
  if (!/^[A-Z]{2}\d{2}[A-Z\d]{10,30}$/.test(v)) return false;
  const reordenado = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let resto = 0;
  for (const c of reordenado) resto = (resto * 10 + Number(c)) % 97;
  return resto === 1;
}

/** NSS mexicano: 11 cifras con dígito de Luhn. */
export function nssValido(valor: string): boolean {
  const v = limpio(valor);
  if (!/^\d{11}$/.test(v)) return false;
  const suma = [...v.slice(0, 10)].reduce((s, c, i) => {
    const d = Number(c) * (i % 2 ? 2 : 1);
    return s + (d > 9 ? d - 9 : d);
  }, 0);
  return (10 - (suma % 10)) % 10 === Number(v[10]);
}

const dato = (d: Pick<DocumentoNuevo, 'datos'>, etiqueta: string) => d.datos.find(x => x.etiqueta.toUpperCase().startsWith(etiqueta))?.valor.trim();

export function revisarDocumento(
  d: Pick<DocumentoNuevo, 'tipo' | 'numero' | 'emitido' | 'vence' | 'datos'>,
  persona: Pick<Persona, 'nacimiento'> | undefined,
  hoy: Date,
): string[] {
  const avisos: string[] = [];
  const num = d.numero?.trim() ?? '';
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

  if ((d.tipo === 'dni' || d.tipo === 'nie') && num) {
    const ok = letraDniCorrecta(num);
    if (ok === null) avisos.push(d.tipo === 'dni' ? 'El DNI debe tener 8 cifras y una letra.' : 'El NIE debe ser X, Y o Z, 7 cifras y una letra.');
    else if (!ok) avisos.push(`La letra del ${d.tipo === 'dni' ? 'DNI' : 'NIE'} no corresponde a sus cifras: revisa que esté bien copiado.`);
  }
  if (d.tipo === 'curp' && num) {
    if (!curpValida(num)) avisos.push('La CURP no tiene un formato válido o su último dígito no cuadra.');
    else if (persona?.nacimiento && nacimientoCurp(num) !== persona.nacimiento) avisos.push('La fecha de nacimiento de la CURP no coincide con la de la persona.');
  }
  if (d.tipo === 'rfc' && num && !rfcValido(num)) avisos.push('El RFC no tiene un formato válido (3 o 4 letras, 6 cifras de fecha y 3 caracteres).');
  if (d.tipo === 'nss' && num && !nssValido(num)) avisos.push('El NSS debe tener 11 cifras y su último dígito no cuadra.');
  if (d.tipo === 'cuenta_bancaria') {
    const clabe = dato(d, 'CLABE');
    if (clabe && !clabeValida(clabe)) avisos.push('La CLABE no es válida: deben ser 18 cifras con su dígito de control.');
    const iban = dato(d, 'IBAN');
    if (iban && !ibanValido(iban)) avisos.push('El IBAN no es válido: revisa que esté bien copiado.');
  }
  if (d.emitido && d.emitido > hoyIso) avisos.push('La fecha de expedición es futura.');
  if (d.emitido && d.vence && d.vence <= d.emitido) avisos.push('La fecha de vencimiento es anterior a la de expedición.');
  if (d.emitido && persona?.nacimiento && d.emitido < persona.nacimiento) avisos.push('La fecha de expedición es anterior al nacimiento de la persona.');
  return avisos;
}
