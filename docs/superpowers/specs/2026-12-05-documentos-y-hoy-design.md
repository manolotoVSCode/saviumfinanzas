# «Hoy» y «Documentos» — diseño

Fecha: 2026-12-05. Estado: Documentos publicado en la web 11.11; Hoy en pausa. El repositorio es público: este documento, las pruebas y el Changelog no llevan nombres, números ni fotos reales.

## Intención

Savium pasa de app financiera a dashboard personal de un solo usuario. Primer paso: una portada «Hoy» y los documentos de la familia (titular, pareja e hijos). El usuario hoy guarda en una nota los números que usa a diario; quiere copiarlos con un clic, tener las fotos bien encuadradas y mandarlas por correo o WhatsApp cuando se las pidan, con la información necesaria como nota.

Fuera, por decisión del usuario: salud (HealthKit) y el resumen semanal que cruza dominios. Quedan para una fase posterior.

## Alcance

- **Personas**: nombre, parentesco (yo, pareja, hijo, hija, otro), fecha de nacimiento y tipo de sangre opcionales. El tipo de sangre se ve junto al nombre y solo va en la nota de los documentos de salud.
- **Documentos**: pasaporte, visa, ESTA, eTA, Global Entry / TSA PreCheck, INE, licencia, CURP, RFC, Seguridad Social de México, DNI, NIE / TIE, Seguridad Social de España, tarjeta sanitaria, acta de nacimiento, tarjeta de residencia, seguro médico, cartilla de vacunación, cuenta bancaria (número, CLABE, IBAN, SWIFT; nunca tarjetas, NIP ni claves), cédula profesional, viajero frecuente y otro. Cada uno: número principal (con el nombre propio de ese documento), otros números con etiqueta, país, expedición, vencimiento, notas, fotos o PDF y «fijar en Hoy». Un documento puede no tener archivo (ESTA, KTN).
- **Recorte**: todo lo que se sube pasa por él. El usuario arrastra cuatro esquinas; la foto se endereza (homografía) a la proporción del documento: tarjeta ISO ID-1, pasaporte ID-3, hoja carta o libre. Gira 90°. Un PDF se convierte en imágenes con pdf.js (`pdfjs-dist`, cargado bajo demanda; hasta 10 páginas) y cada página se recorta; de una misma página se pueden sacar varias partes (frente y reverso escaneados en una hoja). Lo ya subido se puede volver a recortar. Sin detección automática de bordes en la web; el escáner de la app del iPhone (VisionKit) es el camino para eso.
- **Compartir**: en PDF o en JPEG. PDF: uno por envío (uno o varios documentos) con la nota arriba y las fotos apaisadas a tamaño real, para que una impresión valga como fotocopia. JPEG: una imagen por documento con sus fotos juntas; la nota va en el mensaje. Hoja de compartir del sistema (Mail, WhatsApp, AirDrop) si el navegador comparte archivos; si no, descarga el PDF y abre WhatsApp o el correo con la nota. Las notas privadas solo van si se marcan. El PDF se escribe sin dependencias (`src/lib/documentos/pdf.ts`).
- **Vigencia**: avisa con antelación según el tipo: pasaporte 270 días (muchos países piden 6 meses de vigencia), visas y Global Entry 180, INE 120, licencia 60, seguro médico 45; CURP, RFC, actas y similares no avisan.
- **Hoy** (en pausa desde el 2026-12-05 por decisión del usuario: sin ruta ni menú; el código queda en `src/pages/Hoy.tsx` y `src/lib/hoy/`): una agenda, no una lista de problemas. A un clic (números fijados); próximos 14 días por día (pagos de CxP, cobros pendientes, renovaciones de documento y cobros de Vencimientos, documentos que vencen, cumpleaños de la familia y tareas del Checklist con fecha); «Te toca importar» (cuentas de banco, tarjeta o ahorro que se venían importando y no tienen nada del mes anterior); Importante (solo alertas graves, máximo tres, con enlace a Alertas) y documentos vencidos o por vencer. Sin patrimonio ni gasto del mes: viven en Informes. Lógica en `src/lib/hoy/`.
- **Pantalla**: búsqueda por palabra (persona, tipo, nombre, números con o sin espacios, país y notas; sin acentos) y por país arriba; selector de persona (toda la familia o una), cabecera por persona con iniciales, edad y tipo de sangre, y documentos agrupados por familia (identidad, viajes, números oficiales, salud) con color propio. Cada documento es una tarjeta: número principal grande que se copia con un clic, foto a la derecha (o hueco para añadirla), números extra y barra de vigencia de la expedición al vencimiento. Editar y Compartir a la vista; fijar arriba y borrar en el menú. Lo fijado sale primero en su grupo. Lo que es solo número (ESTA, eTA, CURP, RFC, NSS, viajero frecuente, cuentas) va en una ficha compacta sin hueco de foto; en el editor, la foto queda plegada como opcional y las fechas solo salen si el tipo vence. La fecha de nacimiento solo va en la nota de identificaciones y viajes. El recorte se calcula por tandas para no congelar la pantalla.
- Solo el administrador: rutas `soloAdmin` y menú. Móvil: «solo escritorio» por ahora.

## Datos y seguridad

Migraciones `20261205120000_documentos.sql` `20261205130000_documentos_espana_sangre.sql` (tipos de España y tipo de sangre) y `20261205140000_documentos_cuenta_bancaria.sql`: tablas `personas` y `documentos` con RLS por dueño y las tres restrictivas de lectores; **sin política de lectura para lectoras** (a diferencia de vencimientos). `documentos.persona_id` con clave ajena compuesta y borrado en cascada. Bucket privado `documentos` (10 MB, JPEG o PDF) con políticas que limitan cada cuenta a su carpeta `<user_id>/…` y excluyen a las lectoras. Los archivos se sirven con URL firmadas de 10 minutos. Prueba de permisos: `supabase/tests/documentos_rls.sql`.

## Pendiente conocido

- La copia de seguridad (`src/lib/backup/respaldo.ts`) aún no incluye personas ni documentos, ni los archivos del bucket.
- La app del iPhone no muestra documentos.
- Borrar una persona o documento borra sus archivos después de la fila; si ese segundo paso falla, quedan archivos huérfanos en el bucket (invisibles para la app).
