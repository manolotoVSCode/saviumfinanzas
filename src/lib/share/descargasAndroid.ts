/**
 * Cifras de descarga de Android para el panel de Savium Share.
 *
 * Las oficiales salen de los informes de Play Console (share_play). Mientras no haya ninguno
 * (ultimo_dia nulo: acceso sin configurar o app todavía en prueba cerrada), se usan las primeras
 * aperturas que registra la propia app en Android, que llegan en tiempo real.
 */
export interface PlayResumen {
  ultimo_dia: string | null;
  ultimo: number;
  semana: number;
  total: number;
}

export interface AperturasPlataforma {
  hoy: number;
  semana: number;
  total: number;
}

export interface DescargasAndroid {
  fuente: 'play' | 'aperturas' | 'ninguna';
  /** Primera cifra: último día con informe (Play) u hoy (aperturas). */
  primera: number;
  semana: number;
  total: number;
}

export function descargasAndroid(play?: PlayResumen | null, aperturas?: AperturasPlataforma | null): DescargasAndroid {
  if (play?.ultimo_dia) {
    return { fuente: 'play', primera: play.ultimo, semana: play.semana, total: play.total };
  }
  if (aperturas) {
    return { fuente: 'aperturas', primera: aperturas.hoy, semana: aperturas.semana, total: aperturas.total };
  }
  return { fuente: 'ninguna', primera: 0, semana: 0, total: 0 };
}
