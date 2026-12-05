-- Categorías archivadas: dejan de ofrecerse al crear o editar movimientos,
-- reglas, importaciones y vencimientos, pero los movimientos antiguos y los
-- informes las siguen mostrando. Sirve para retirar categorías que ya tienen
-- movimientos y por eso no se pueden borrar sin reescribir el historial.
ALTER TABLE public.categorias
  ADD COLUMN IF NOT EXISTS archivada BOOLEAN NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
