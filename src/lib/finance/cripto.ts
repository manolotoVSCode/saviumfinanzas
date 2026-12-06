/** Saldos en moneda normal dentro de un exchange (p. ej. 1000 EUR en Binance): se valoran con el tipo de cambio. */
export const FIAT_CRIPTO = ['EUR', 'USD'] as const;
export const esFiat = (simbolo: string) => (FIAT_CRIPTO as readonly string[]).includes(simbolo.toUpperCase());

/** Ids de CoinGecko de las monedas de siempre, guardadas antes de que existiera la columna coingecko_id. */
export const COINGECKO_BASE: Record<string, string> = { BTC: 'bitcoin', ETH: 'ethereum', SHIB: 'shiba-inu' };

/** Lo que se pide a la función de precios: símbolos (sin fiat) y su id de CoinGecko cuando se conoce. */
export function pedidoPrecios(criptos: { simbolo: string; coingecko_id?: string | null }[]): { symbols: string[]; ids: Record<string, string> } {
  const ids: Record<string, string> = {};
  for (const c of criptos) {
    if (esFiat(c.simbolo)) continue;
    const id = c.coingecko_id ?? COINGECKO_BASE[c.simbolo.toUpperCase()];
    if (id) ids[c.simbolo.toUpperCase()] = id;
  }
  return { symbols: Object.keys(ids).sort(), ids };
}

export interface MonedaCoinGecko { id: string; simbolo: string; nombre: string; rango: number | null; imagen?: string }

/** Buscador público de CoinGecko (permite llamadas desde el navegador). Ordena por capitalización. */
export async function buscarMonedas(texto: string, signal?: AbortSignal): Promise<MonedaCoinGecko[]> {
  const q = texto.trim();
  if (q.length < 2) return [];
  const r = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, { signal });
  if (!r.ok) throw new Error('CoinGecko no respondió');
  const d = (await r.json()) as { coins?: { id: string; symbol: string; name: string; market_cap_rank: number | null; thumb?: string }[] };
  return (d.coins ?? [])
    .slice(0, 12)
    .map(c => ({ id: c.id, simbolo: c.symbol.toUpperCase(), nombre: c.name, rango: c.market_cap_rank, imagen: c.thumb }))
    .sort((a, b) => (a.rango ?? 1e9) - (b.rango ?? 1e9));
}
