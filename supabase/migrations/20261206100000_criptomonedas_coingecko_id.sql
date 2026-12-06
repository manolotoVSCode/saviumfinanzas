-- Criptomonedas: cualquier moneda de CoinGecko (buscador en la web). Se guarda su id de CoinGecko
-- (p. ej. 'solana') para pedir el precio; las de siempre (BTC, ETH, SHIB) pueden seguir sin él.
-- Los saldos en EUR o USD dentro de un exchange van como simbolo 'EUR' o 'USD', sin id ni precio de CoinGecko.
alter table public.criptomonedas add column if not exists coingecko_id text;
alter table public.criptomonedas drop constraint if exists criptomonedas_coingecko_id_formato;
alter table public.criptomonedas add constraint criptomonedas_coingecko_id_formato
  check (coingecko_id is null or coingecko_id ~ '^[a-z0-9-]{1,80}$');
