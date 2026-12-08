-- Pagos en plazos o con el IVA aparte (anualidad de tarjeta en 3 mensualidades + IVA):
-- palabras de los cargos que se suman al que cubre la ocurrencia, alternativas separadas por comas.
-- Solo lo usan los pagos de ancla fija. Aplicar ANTES de publicar la web que lo lee.
alter table public.vencimientos add column if not exists sumar_texto text;
alter table public.vencimientos add constraint vencimientos_sumar_texto_largo check (sumar_texto is null or char_length(sumar_texto) <= 200);
