-- Documentos de España (DNI, NIE/TIE, Seguridad Social, tarjeta sanitaria) y tipo de sangre por persona.

alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check check (tipo in (
  'pasaporte', 'visa', 'esta', 'eta', 'global_entry', 'ine', 'licencia', 'curp', 'rfc', 'nss',
  'dni', 'nie', 'nuss', 'tarjeta_sanitaria',
  'acta_nacimiento', 'residencia', 'seguro_medico', 'cartilla_vacunacion', 'cedula_profesional',
  'viajero_frecuente', 'otro'
));

alter table public.personas add column tipo_sangre text
  check (tipo_sangre in ('O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'));
