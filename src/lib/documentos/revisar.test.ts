import { describe, expect, it } from 'vitest';
import { clabeValida, curpValida, ibanValido, letraDniCorrecta, nacimientoCurp, nssValido, revisarDocumento } from './revisar';

// Números de ejemplo (de documentación pública o inventados con su dígito de control), no de personas reales.
describe('validadores', () => {
  it('letra del DNI y del NIE', () => {
    expect(letraDniCorrecta('12345678Z')).toBe(true);
    expect(letraDniCorrecta('12345678-A')).toBe(false);
    expect(letraDniCorrecta('X1234567L')).toBe(true);
    expect(letraDniCorrecta('1234')).toBeNull();
  });
  it('CURP con su dígito y su fecha', () => {
    expect(curpValida('GOMC800101HDFRRR00')).toBe(true);
    expect(curpValida('GOMC800101HDFRRR01')).toBe(false);
    expect(nacimientoCurp('GOMC800101HDFRRR00')).toBe('1980-01-01');
  });
  it('CLABE, IBAN y NSS', () => {
    expect(clabeValida('032180000118359719')).toBe(true);
    expect(clabeValida('032180000118359718')).toBe(false);
    expect(ibanValido('ES91 2100 0418 4502 0005 1332')).toBe(true);
    expect(ibanValido('ES92 2100 0418 4502 0005 1332')).toBe(false);
    expect(nssValido('12345678903')).toBe(true);
    expect(nssValido('12345678904')).toBe(false);
  });
});

describe('revisarDocumento', () => {
  const hoy = new Date(2026, 11, 6);
  const base = { numero: null, emitido: null, vence: null, datos: [] };
  it('sin nada raro no avisa', () => {
    expect(revisarDocumento({ ...base, tipo: 'dni', numero: '12345678Z', emitido: '2025-05-05', vence: '2035-05-05' }, { nacimiento: '1980-01-01' }, hoy)).toEqual([]);
  });
  it('avisa de la letra, las fechas y la CURP que no cuadra con la persona', () => {
    expect(revisarDocumento({ ...base, tipo: 'dni', numero: '12345678A', emitido: '2027-01-01', vence: '2026-01-01' }, undefined, hoy)).toHaveLength(3);
    expect(revisarDocumento({ ...base, tipo: 'curp', numero: 'GOMC800101HDFRRR00' }, { nacimiento: '1980-01-02' }, hoy))
      .toEqual(['La fecha de nacimiento de la CURP no coincide con la de la persona.']);
  });
  it('revisa CLABE e IBAN de una cuenta', () => {
    expect(revisarDocumento({ ...base, tipo: 'cuenta_bancaria', datos: [{ etiqueta: 'CLABE', valor: '032180000118359718' }, { etiqueta: 'IBAN', valor: 'ES9121000418450200051332' }] }, undefined, hoy)).toHaveLength(1);
  });
});
