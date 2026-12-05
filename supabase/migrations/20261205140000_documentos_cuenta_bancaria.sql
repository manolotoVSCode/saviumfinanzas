-- Cuentas bancarias entre los «documentos» (solo números: cuenta, CLABE, IBAN, SWIFT). Nunca tarjetas, NIP ni claves de acceso.

alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check check (tipo in (
  'pasaporte', 'visa', 'esta', 'eta', 'global_entry', 'ine', 'licencia', 'curp', 'rfc', 'nss',
  'dni', 'nie', 'nuss', 'tarjeta_sanitaria', 'cuenta_bancaria',
  'acta_nacimiento', 'residencia', 'seguro_medico', 'cartilla_vacunacion', 'cedula_profesional',
  'viajero_frecuente', 'otro'
));
