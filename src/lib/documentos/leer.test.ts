import { describe, expect, it } from 'vitest';
import { digitoControl, leerDocumento } from './leer';

// Ejemplos de la norma ICAO 9303 (país ficticio UTO) y números inventados con su dígito de control.
const HOY = new Date(2026, 11, 6);

describe('leerDocumento', () => {
  it('dígito de control ICAO', () => {
    expect(digitoControl('L898902C3')).toBe(6);
    expect(digitoControl('740812')).toBe(2);
  });

  it('lee la franja del pasaporte aunque haya texto alrededor y espacios', () => {
    const texto = 'PASAPORTE\nAlgo de ruido\nP<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO 7408122F1204159ZE184226B<<<<<10\n';
    expect(leerDocumento(texto, 'pasaporte', HOY)).toEqual({
      numero: 'L898902C3', nacimiento: '1974-08-12', vence: '2012-04-15', pais: 'UTO', fiable: true,
    });
  });

  it('descarta la franja si un dígito de control no cuadra', () => {
    const texto = 'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C37UTO7408122F1204159ZE184226B<<<<<10';
    expect(leerDocumento(texto, 'pasaporte', HOY)).toBeNull();
  });

  it('tarjeta TD1 y DNI español: número de la persona en el campo opcional y soporte aparte', () => {
    expect(leerDocumento('I<UTOD231458907<<<<<<<<<<<<<<<\n7408122F1204159UTO<<<<<<<<<<<6\nERIKSSON<<ANNA<MARIA<<<<<<<<<<', 'residencia', HOY))
      .toMatchObject({ numero: 'D23145890', vence: '2012-04-15' });
    expect(leerDocumento('IDESPAAA000000012345678Z<<<<<<\n8001014M3001019ESP<<<<<<<<<<<0\nAPELLIDO<<NOMBRE<<<<<<<<<<<<<<', 'dni', HOY)).toEqual({
      numero: '12345678Z', nacimiento: '1980-01-01', vence: '2030-01-01', pais: 'España', fiable: true,
      datos: [{ etiqueta: 'Número de soporte', valor: 'AAA000000' }],
    });
  });

  it('sin franja reconoce CURP y DNI con su control', () => {
    expect(leerDocumento('CLAVE: GOMC800101HDFRRR00 otra cosa', 'curp', HOY)).toEqual({ numero: 'GOMC800101HDFRRR00', fiable: true });
    expect(leerDocumento('DNI 12345678 Z', 'dni', HOY)).toEqual({ numero: '12345678Z', fiable: true });
    expect(leerDocumento('DNI 12345678A', 'dni', HOY)).toBeNull();
  });
});

describe('errores típicos del lector', () => {
  it('corrige O/0 e I/1 donde la norma exige cifras o letras', () => {
    // País leído «UT0», fecha con «O» y control con «Z» en vez de 2.
    const texto = 'P<UT0ERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UT07408122F12O4159ZE184226B<<<<<10';
    expect(leerDocumento(texto, 'pasaporte', HOY)).toMatchObject({ numero: 'L898902C3', vence: '2012-04-15', pais: 'UTO' });
  });
});

describe('DNI en la franja', () => {
  it('recupera la letra leída como cifra parecida (Z como 7) si cuadra con las cifras', () => {
    expect(leerDocumento('IDESPAAA0000000123456787<<<<<<\n8001014M3001019ESP<<<<<<<<<<<0', 'dni', HOY)).toMatchObject({ numero: '12345678Z' });
  });
  it('no propone el número si la letra no cuadra', () => {
    expect(leerDocumento('IDESPAAA000000012345678A<<<<<<\n8001014M3001019ESP<<<<<<<<<<<0', 'dni', HOY)?.numero).toBeUndefined();
  });
});
