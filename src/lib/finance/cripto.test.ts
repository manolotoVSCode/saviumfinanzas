import { describe, expect, it } from 'vitest';
import { esFiat, pedidoPrecios } from './cripto';

describe('pedidoPrecios', () => {
  it('usa el id guardado, cae a las de siempre y deja fuera EUR y USD', () => {
    expect(pedidoPrecios([
      { simbolo: 'SOL', coingecko_id: 'solana' },
      { simbolo: 'BTC' },
      { simbolo: 'EUR' },
      { simbolo: 'RARA', coingecko_id: null },
    ])).toEqual({ symbols: ['BTC', 'SOL'], ids: { SOL: 'solana', BTC: 'bitcoin' } });
  });
  it('reconoce el efectivo', () => {
    expect(esFiat('eur')).toBe(true);
    expect(esFiat('BTC')).toBe(false);
  });
});
