import { describe, expect, it } from 'vitest';
import { descargasAndroid } from './descargasAndroid';

const aperturas = { hoy: 1, semana: 3, total: 36 };

describe('descargasAndroid', () => {
  it('usa los informes de Play cuando ya hay alguno', () => {
    const play = { ultimo_dia: '2026-12-12', ultimo: 2, semana: 9, total: 40 };
    expect(descargasAndroid(play, aperturas)).toEqual({ fuente: 'play', primera: 2, semana: 9, total: 40 });
  });

  it('sin informes de Play usa las primeras aperturas de Android', () => {
    const play = { ultimo_dia: null, ultimo: 0, semana: 0, total: 0 };
    expect(descargasAndroid(play, aperturas)).toEqual({ fuente: 'aperturas', primera: 1, semana: 3, total: 36 });
  });

  it('sin Play ni aperturas (base antigua) devuelve ceros', () => {
    expect(descargasAndroid(undefined, undefined)).toEqual({ fuente: 'ninguna', primera: 0, semana: 0, total: 0 });
  });
});
