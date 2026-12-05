-- PDF completos (actas, títulos, escrituras escaneadas): el almacén de documentos pasa de 10 MB a 25 MB por archivo,
-- el mismo límite que ya comprueba el editor antes de subir.
update storage.buckets set file_size_limit = 26214400 where id = 'documentos';
