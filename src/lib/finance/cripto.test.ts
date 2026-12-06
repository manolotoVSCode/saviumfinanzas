import { describe, expect, it } from 'vitest';
import { esFiat, pedidoPrecios, repartirPedido } from './cripto';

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

describe('repartirPedido', () => {
  it('las de siempre van por la función y el resto directo a CoinGecko', () => {
    expect(repartirPedido(pedidoPrecios([{ simbolo: 'BTC' }, { simbolo: 'SOL', coingecko_id: 'solana' }, { simbolo: 'ETH', coingecko_id: 'ethereum' }])))
      .toEqual({ base: ['BTC', 'ETH'], otras: { SOL: 'solana' } });
  });
});
