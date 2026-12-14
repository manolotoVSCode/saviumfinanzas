import { Badge } from '@/components/ui/badge';
import { Moon, Sparkles, Shield, BarChart3, Upload, Wallet, Tag, Globe, Users, Bug, Zap, HeartHandshake, Database, Bell, Search, Copy, Smartphone } from 'lucide-react';

interface ChangelogEntry {
  version: string;
  date: string;
  changes: { icon: React.ReactNode; text: string; type: 'feature' | 'fix' | 'improvement' }[];
}

const changelog: ChangelogEntry[] = [
  {
    version: '11.21',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Smartphone className="h-4 w-4" />, text: 'Panel de Savium Share: las descargas de Android ya se ven (primeras aperturas de la app) mientras no lleguen los informes oficiales de Google Play', type: 'improvement' },
    ],
  },
  {
    version: '11.20',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'Vencimientos: «Otros cargos que se suman» junta los plazos y el IVA aparte de un pago (como una anualidad en 3 mensualidades) y muestra el total', type: 'feature' },
    ],
  },
  {
    version: '11.19',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Suscripciones: el aviso de subida de precio y la flecha de tendencia solo cuentan los cargos de la subcategoría Suscripciones; las compras con la misma descripción (Amazon) ya no se mezclan', type: 'fix' },
    ],
  },
  {
    version: '11.18',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importar: el desplegable ya no repite las cinco cuentas de los atajos; solo trae las demás, por uso', type: 'improvement' },
    ],
  },
  {
    version: '11.17',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importar: arriba salen las cinco cuentas con más movimientos y el desplegable entero va de más a menos uso', type: 'improvement' },
    ],
  },
  {
    version: '11.16',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Search className="h-4 w-4" />, text: 'Documentos: al subir la foto se lee en tu navegador (sin enviarla a nadie) y rellena número, vencimiento, país y soporte si están vacíos; al guardar avisa si lo escrito no coincide con la foto', type: 'feature' },
    ],
  },
  {
    version: '11.15',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: todas las fichas compactas, sin «Sin número»; botón Ver para abrir fotos y PDF en grande y pasar de uno a otro', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'Documentos: miniaturas ligeras (unos KB) para fotos y PDF; la lista ya no descarga los archivos completos', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: vista Tabla por persona, ordenable por vencimiento, con copiar número de un clic', type: 'feature' },
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: al subir una foto se marca sola el documento; un PDF se guarda completo y se recorta solo si quieres', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'Documentos: al guardar revisa la letra del DNI o NIE, la CURP (y su fecha de nacimiento), RFC, NSS, CLABE, IBAN y las fechas', type: 'feature' },
      { icon: <Bell className="h-4 w-4" />, text: 'Dashboard: aviso de documentos vencidos o que vencen en menos de 3 meses', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Criptomonedas: buscador de cualquier moneda de CoinGecko y saldos en efectivo EUR o USD dentro de un exchange', type: 'feature' },
    ],
  },
  {
    version: '11.14',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'Alertas: los documentos vencidos o por vencer avisan en Alertas y en el resumen del móvil, según el plazo de aviso de cada tipo; si los renuevas o se vencen, vuelven a avisar', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Inversiones: vuelven las tarjetas de totales; el rendimiento suma el cambio de valor y los intereses cobrados en otras cuentas, sin contar nada dos veces, y «Cobrado este año» indica que ya va incluido', type: 'fix' },
    ],
  },
  {
    version: '11.13',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: un PDF de varias hojas (acta, título, escritura) se guarda completo, sin recortar, hasta 25 MB; se ve entero y se comparte tal cual', type: 'feature' },
    ],
  },
  {
    version: '11.12',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: «Seleccionar varios» para enviar juntos documentos y números, con un solo texto agrupado por persona y las fotos solo de los que tienen', type: 'feature' },
    ],
  },
  {
    version: '11.11',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Documentos: identificaciones, viajes, números oficiales y cuentas bancarias de toda la familia, con búsqueda por palabra y por país, tipo de sangre, fotos y PDF recortados, aviso antes de que venzan, números que se copian con un clic y envío en PDF o JPEG por correo o WhatsApp', type: 'feature' },
    ],
  },
  {
    version: '11.10',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Privacidad: tras unos minutos sin actividad (3 de inicio) dentro de Savium la pantalla se desenfoca para que nadie vea tus cifras; vuelve con un clic dentro de la página. El tiempo se elige en Configuración → Privacidad en pantalla (o «Nunca»)', type: 'feature' },
    ],
  },
  {
    version: '11.9',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'El contador de vencimientos ya no parpadea en rojo al abrir: espera a que carguen los movimientos', type: 'fix' },
      { icon: <Smartphone className="h-4 w-4" />, text: 'En el iPhone la web lleva a la app del App Store; en computadora y iPad sigue igual', type: 'improvement' },
      { icon: <Search className="h-4 w-4" />, text: 'Movimientos: «Seleccionar todas» marca solo la página visible y la selección se vacía al cambiar filtros; duplicar valida exactamente lo que muestra; un filtro guardado de una cuenta o categoría borrada vuelve a «Todas»', type: 'fix' },
      { icon: <Tag className="h-4 w-4" />, text: 'Importar ya no propone categorías archivadas (la fila queda en Sin asignar) y archivar solo confirma cuando se guardó', type: 'fix' },
    ],
  },
  {
    version: '11.8',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Search className="h-4 w-4" />, text: 'Movimientos: filtros más simples (buscar, cuenta, periodo y categoría a la vista; el resto en «Más filtros»), etiquetas de los filtros activos, periodos como «Mes anterior» o «Este año», cuentas con buscador y ordenadas por uso sin las archivadas, y resultados por páginas', type: 'improvement' },
      { icon: <Copy className="h-4 w-4" />, text: 'Duplicar varios movimientos: cada copia puede llevar su propio comentario', type: 'improvement' },
      { icon: <Bell className="h-4 w-4" />, text: 'Vencimientos: pagos y cobros ya no se marcan a mano; dicen si están pagados, cobrados, pendientes de importar o sin movimiento, teniendo en cuenta el mes de retraso de las importaciones', type: 'improvement' },
    ],
  },
  {
    version: '11.7',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Tag className="h-4 w-4" />, text: 'Categorías: cada subcategoría muestra entre paréntesis cuántos movimientos tiene, «Sin asignar» se resalta en rojo y, en la cuenta con Vencimientos, desaparecen las tarjetas de seguimiento', type: 'improvement' },
    ],
  },
  {
    version: '11.6',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importación: en la vista previa ya puedes devolver una fila a «Sin asignar» para revisarla después, y esas filas vuelven a resaltarse en amarillo', type: 'fix' },
    ],
  },
  {
    version: '11.5',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Tag className="h-4 w-4" />, text: 'Categorías: ahora puedes archivar las que ya no usas aunque tengan movimientos. Dejan de ofrecerse al crear movimientos, importar, crear reglas y en vencimientos, pero el historial y los informes las conservan. Se recuperan desde el filtro «Archivadas»', type: 'feature' },
    ],
  },
  {
    version: '11.4',
    date: 'Diciembre 2026',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Movimientos: al crear o editar, las cuentas salen de la más usada a la menos usada, y las categorías como en la app: arriba las cinco más usadas de los últimos 90 días y después agrupadas por categoría', type: 'improvement' },
    ],
  },
  {
    version: '11.3',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Movimientos: escribir en el formulario de alta o edición ya no va lento ni pierde letras al teclear rápido. También en los formularios de cuentas y categorías', type: 'fix' },
    ],
  },
  {
    version: '11.2',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Pendientes: el total por cobrar convierte cada pendiente a tu divisa antes de sumar; antes sumaba pesos y euros como si fueran la misma moneda. También en el aviso del dashboard', type: 'fix' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Dashboard más limpio: sin centavos en los resúmenes, color solo para variaciones y negativos, sin cajas dentro de tarjetas y gráfica de 12 meses con menos líneas', type: 'improvement' },
    ],
  },
  {
    version: '11.1',
    date: 'Diciembre 2026',
    changes: [
      { icon: <Wallet className="h-4 w-4" />, text: 'Dashboard: franja de patrimonio debajo de pagos grandes y pendientes, con el patrimonio disponible (efectivo, bancos e inversiones menos tarjetas) aparte de los inmuebles netos de hipoteca y de las empresas', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Dashboard: activos y pasivos abiertos por tipo, con su porcentaje, su importe por moneda y las cuentas a un toque', type: 'improvement' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Informes: nueva pestaña Categorías con el top 10, el donut y la tasa de ahorro mensual; el dashboard deja la tasa de ahorro del año en la tarjeta anual', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'La distribución de activos incluye los bienes raíces', type: 'fix' },
    ],
  },
  {
    version: '11.0',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'Vencimientos sustituye a Pagos Anuales: seguros, refrendo, predial y documentos con avisos a 60, 30, 15 y 3 días; al importar, cada pago reconocido se cierra solo y aparece el siguiente', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Cuentas por pagar: dos pagos anuales de la misma subcategoría ya salen los dos, y los abandonados dejan de contar', type: 'fix' },
      { icon: <Bell className="h-4 w-4" />, text: 'Aviso de fin de pronto pago y de subida al renovar', type: 'feature' },
      { icon: <Database className="h-4 w-4" />, text: 'Los pagos anuales que desactivas se guardan en tu cuenta, no en cada navegador; el total anual convierte divisas', type: 'fix' },
    ],
  },
  {
    version: '10.15',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Globe className="h-4 w-4" />, text: 'Panel de Savium Share: versión publicada en la App Store, versión más alta en uso y versión mínima por separado para iPhone y Android', type: 'feature' },
    ],
  },
  {
    version: '10.14',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Wallet className="h-4 w-4" />, text: 'Cuentas: se pueden archivar; las archivadas no salen en la lista salvo con el filtro «Ver archivadas»', type: 'feature' },
      { icon: <Globe className="h-4 w-4" />, text: 'Cuentas: datos bancarios por país del banco (CLABE en México, número de cuenta y routing ABA en EE. UU., IBAN en Europa, SWIFT en todos), validados y con botón para copiarlos', type: 'feature' },
    ],
  },
  {
    version: '10.13',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Configuración: la lista de tareas del Checklist va plegada y se abre solo si la pides', type: 'improvement' },
    ],
  },
  {
    version: '10.12',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Wallet className="h-4 w-4" />, text: 'Cuentas: CLABE opcional en cada cuenta, con comprobación del dígito de control, visible en la lista y con botón para copiarla', type: 'feature' },
    ],
  },
  {
    version: '10.11',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Checklist: una tarea con fecha puede repetirse cada mes; al marcarla queda hecha ese mes y su fecha pasa sola al mes siguiente', type: 'feature' },
    ],
  },
  {
    version: '10.10',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Checklist: apunta en Configuración lo que tienes que actualizar en tus transacciones, con fecha y transacción opcionales; consúltalo en la nueva página Checklist y, si pasa la fecha sin completarlo, aparece en Alertas', type: 'feature' },
    ],
  },
  {
    version: '10.9',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Menú Apps: solo queda Savium Share; salen los paneles de Savium Rewards y Savium Piggy Bank', type: 'improvement' },
    ],
  },
  {
    version: '10.8',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Database className="h-4 w-4" />, text: 'Copia de seguridad completa: todas las tablas y páginas en un archivo JSON, sin descarga si algo falla, y opción de restaurar', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Recuperar contraseña: el enlace del correo abre una pantalla para crear la nueva y se confirma el envío', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'Si una pantalla falla al cargar se ofrece recargar, en lugar de quedar en blanco', type: 'fix' },
    ],
  },
  {
    version: '10.7',
    date: 'Noviembre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importar: vuelven a leerse los movimientos de ING (cabecera «F. VALOR»)', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'Nueva transacción: la lista de cuentas y categorías hace scroll, y si falta la cuenta o la categoría se indica cuál', type: 'fix' },
    ],
  },
  {
    version: '10.6',
    date: 'Octubre 2026',
    changes: [
      { icon: <Users className="h-4 w-4" />, text: 'Panel de Savium Share: iPhone y Android por separado, descargas de Google Play y una sección con desinstalaciones, valoración, cierres inesperados y reseñas', type: 'feature' },
    ],
  },
  {
    version: '10.5',
    date: 'Octubre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Al entrar desde el navegador de un iPhone o iPad, Savium propone descargar la app (una vez por visita) y Safari muestra su banner del App Store', type: 'feature' },
    ],
  },
  {
    version: '10.4',
    date: 'Octubre 2026',
    changes: [
      { icon: <Users className="h-4 w-4" />, text: 'Panel de Savium Share: los comentarios de «Ayúdanos a mejorar» muestran el nombre de quien escribe (desde Savium Share 4.2)', type: 'improvement' },
    ],
  },
  {
    version: '10.3',
    date: 'Octubre 2026',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Panel de Savium Share: cifras de hoy (movimientos, grupos nuevos), grupos dormidos, iPhone sin grupos y descargas (App Store Connect y primeras aperturas)', type: 'feature' },
      { icon: <Bell className="h-4 w-4" />, text: 'Menú Apps: número rojo con los comentarios sin leer de Savium Share y Savium Piggy Bank, también con el grupo plegado', type: 'improvement' },
    ],
  },
  {
    version: '10.2',
    date: 'Octubre 2026',
    changes: [
      { icon: <Users className="h-4 w-4" />, text: 'Cuentas de amigos: tienen toda la app salvo lo personal del administrador (Para mi familia, contactos y código de emergencia, paneles de las apps), que ni sale en Configuración ni se abre por su dirección', type: 'feature' },
    ],
  },
  {
    version: '10.1',
    date: 'Octubre 2026',
    changes: [
      { icon: <Wallet className="h-4 w-4" />, text: 'Savium Rewards en el menú Apps: tus tarjetas de fidelidad y las compartidas de la familia, con su código para enseñarlo en caja; y para el administrador, miembros e invitaciones, uso y catálogo de programas', type: 'feature' },
    ],
  },
  {
    version: '10.0',
    date: 'Octubre 2026',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Panel de uso de Savium Share para el administrador: grupos, personas, movimientos, actividad diaria, categorías, divisas, repartos y grupos recientes (sin nombres)', type: 'feature' },
    ],
  },
  {
    version: '9.9',
    date: 'Octubre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Login: debajo del botón Entrar se escribe a máquina una de las frases de la app («Cuadrando cuentas desde 2025»…), distinta cada vez; en el Dashboard se escribe otra debajo del título', type: 'improvement' },
    ],
  },
  {
    version: '9.8',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Inversiones: se quitan temporalmente las tarjetas de Invertido, Valor actual, Rendimiento y Cobrado este año hasta cuadrar sus cifras', type: 'fix' },
    ],
  },
  {
    version: '9.7',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Inversiones: el dinero que metes o sacas de la cuenta vinculada (categorías de tipo Aportación o Retiro) cuenta como capital invertido, no como rendimiento; antes las aportaciones a QUANT inflaban el rendimiento en más de 9 millones', type: 'fix' },
    ],
  },
  {
    version: '9.6',
    date: 'Octubre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Acceso de solo lectura también en la web: una lectora ve las mismas cifras que el titular (Dashboard, Transacciones, Inversiones con cripto, CxC, CxP, Suscripciones y sus alertas sin las descartadas) sin poder apuntar, editar, borrar, descartar, importar ni exportar; sin reglas, cuentas, categorías ni «Para mi familia», y en Configuración solo la apariencia y cerrar sesión', type: 'fix' },
    ],
  },
  {
    version: '9.5',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'Dashboard: aviso arriba del todo con los pagos grandes por realizar (provisiones de CxP de 100,000 MXN o más, sea cual sea su fecha; las de otra divisa se comparan convertidas a pesos)', type: 'feature' },
    ],
  },
  {
    version: '9.4',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'CxP: «Mis provisiones» lista todas las provisiones aunque caigan fuera de los próximos 30, 60 o 90 días (antes una provisión para dentro de 3 meses parecía no haberse guardado), y al guardar sale un aviso', type: 'fix' },
    ],
  },
  {
    version: '9.3',
    date: 'Octubre 2026',
    changes: [
      { icon: <Wallet className="h-4 w-4" />, text: 'CxP: provisiones manuales para apartar dinero de pagos futuros (únicos o que se repiten cada mes, bimestre, trimestre, semestre o año). Suman en el total por pagar y en el colchón, pero no mueven el saldo de ninguna cuenta; se marcan como pagadas a mano, como los cobros en CxC, y las que se repiten pasan solas al siguiente periodo', type: 'feature' },
    ],
  },
  {
    version: '9.2',
    date: 'Octubre 2026',
    changes: [
      { icon: <HeartHandshake className="h-4 w-4" />, text: '«Para mi familia» sale del menú y pasa a Configuración, y se abre directamente para editarla (sin la portada)', type: 'improvement' },
    ],
  },
  {
    version: '9.1',
    date: 'Octubre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Más Mac: todas las páginas con el mismo título grande a la izquierda (y «‹ Volver» como en iOS), sin tarjetas dentro de tarjetas, tablas como listas de macOS (filas alternas y cabecera fija), puntero de flecha, barras de desplazamiento finas, cifras alineadas y pantalla de acceso de cristal', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'El Dashboard se marca en el menú al abrir la web, y las cifras de arriba de Inversiones ya no se cortan', type: 'fix' },
      { icon: <Globe className="h-4 w-4" />, text: 'Lista para guardarla en el Dock (Safari → Archivo → Añadir al Dock): la ventana toma el gris o el negro del fondo según la apariencia', type: 'improvement' },
    ],
  },
  {
    version: '9.0',
    date: 'Octubre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Aspecto de la app del iPhone: fondo gris de iOS, tarjetas blancas redondeadas sin borde, el verde de la App en botones y menú, botones en cápsula, y barra lateral, diálogos y menús de cristal translúcido (en claro y en oscuro)', type: 'improvement' },
    ],
  },
  {
    version: '8.9',
    date: 'Octubre 2026',
    changes: [
      { icon: <Moon className="h-4 w-4" />, text: 'Modo oscuro: Configuración → Apariencia (Automática, Clara u Oscura, como en la app del iPhone). El oscuro usa los colores de iOS: fondo negro, tarjetas gris grafito y las gráficas en azul', type: 'feature' },
    ],
  },
  {
    version: '8.8',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bell className="h-4 w-4" />, text: 'Alerta por criptomoneda: en Inversiones → Criptomonedas, la campana de cada cripto pone dos niveles del % sobre tu precio de compra, con su signo (por ejemplo, avisar al recuperarse a −20% o al caer a −95%; todas las compras de esa moneda juntas). Al llegar sale en Alertas y en el Dashboard, y también en el Inicio de la app del iPhone', type: 'feature' },
    ],
  },
  {
    version: '8.7',
    date: 'Octubre 2026',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Configuración → Contactos de emergencia: los correos que reciben el aviso de seguridad de la app del iPhone, y el código de emergencia (se guarda cifrado)', type: 'feature' },
    ],
  },
  {
    version: '8.6',
    date: 'Octubre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Al importar, una regla acotada por monto o por cuenta gana al historial: el cargo de Amazon Prime ya no se clasifica como compra de Amazon solo porque el banco usa el mismo texto para ambos', type: 'fix' },
    ],
  },
  {
    version: '8.5',
    date: 'Octubre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Al importar, un cargo que se repite casi a diario con el mismo texto (las casetas de AMEX) ya no se marca como "¿Duplicado?" por parecerse al del día anterior: con el mismo texto del banco solo es duplicado si también coincide el día', type: 'fix' },
    ],
  },
  {
    version: '8.4',
    date: 'Octubre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Los movimientos del día 1 ya cuentan en su mes y no en el anterior (las fechas se leían en UTC): cuadran el dashboard, la tendencia mensual, los comparativos, Por pagar, la exportación a Excel y la lista de movimientos', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'La fecha de "hoy" en los formularios ya no salta al día siguiente después de las 18:00', type: 'fix' },
    ],
  },
  {
    version: '8.3',
    date: 'Octubre 2026',
    changes: [
      { icon: <HeartHandshake className="h-4 w-4" />, text: '"Para mi familia" aparece en rojo en el menú y abre con una portada: el contenido solo se muestra al pulsar "Abrir solo en caso de que ya no esté"', type: 'improvement' },
    ],
  },
  {
    version: '8.2',
    date: 'Octubre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Al importar, los movimientos que ya están en la cuenta (mismo importe, ±2 días, aunque la descripción sea otra) entran desmarcados con el aviso "¿Duplicado?" y un filtro propio', type: 'feature' },
    ],
  },
  {
    version: '8.1',
    date: 'Septiembre 2026',
    changes: [
      { icon: <HeartHandshake className="h-4 w-4" />, text: 'Nueva página "Para mi familia": carta de primeros pasos, contactos clave, seguros, documentos y accesos, más el patrimonio y los pagos recurrentes calculados solos, cada partida con su nota para la familia. Se guarda sola mientras escribes', type: 'feature' },
      { icon: <Bell className="h-4 w-4" />, text: 'Alerta para revisar la información familiar cuando pasan más de 180 días sin marcarla como revisada', type: 'feature' },
      { icon: <Database className="h-4 w-4" />, text: 'La copia de seguridad incluye la información familiar y ya no se rompe con comillas o saltos de línea en los textos', type: 'fix' },
    ],
  },
  {
    version: '8.0',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Al abrir el detalle de una categoría de gasto, un reembolso ya no aparece en 0.00: se muestra en verde con su importe y se resta del total, así el detalle cuadra con la tarjeta del dashboard', type: 'fix' },
      { icon: <Tag className="h-4 w-4" />, text: 'Al importar, un abono cuya categoría sugerida es de gasto se marca solo como reembolso (la casilla sigue mandando)', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Los reembolsos ya pueden vincularse con un pendiente por cobrar al importar', type: 'improvement' },
      { icon: <Upload className="h-4 w-4" />, text: 'Los atajos de cuenta al importar aparecen desde el primer día: sin historial en el navegador se deducen de tus cuentas con más movimientos', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'Si la importación falla, el aviso dice el motivo real en vez de un "Error al importar" genérico', type: 'fix' },
    ],
  },
  {
    version: '7.9',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Tag className="h-4 w-4" />, text: 'Reglas: cada una muestra "Gana / Candidatas" — las transacciones que se lleva frente a las que podría clasificar — y el aviso de solape distingue el reparto intencional (por monto o cuenta) del que deja una regla sin aplicarse nunca', type: 'improvement' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Panel "Salud de las reglas": reglas que nunca se aplican, sin coincidencias, palabras clave repetidas, compartidas entre dos reglas y demasiado cortas', type: 'feature' },
      { icon: <Upload className="h-4 w-4" />, text: 'Al importar, las últimas cuentas usadas salen como botones directos y encabezan el desplegable: un clic y a soltar el archivo', type: 'improvement' },
      { icon: <Tag className="h-4 w-4" />, text: 'Palabras clave de una regla con "palabra completa": un clic en la etiqueta y SPA deja de coincidir con SPAIN sin afectar al resto de reglas', type: 'feature' },
      { icon: <Bug className="h-4 w-4" />, text: 'Las palabras clave repetidas dentro de una regla ya no se guardan, aunque estén escritas con otras mayúsculas o espacios', type: 'fix' },
    ],
  },
  {
    version: '7.8',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Las suscripciones ya no se rebarajan al entrar: van en orden alfabético fijo (antes se ordenaban por último pago, la fecha que el propio sincronizador mueve)', type: 'fix' },
      { icon: <Upload className="h-4 w-4" />, text: 'En el preview de importación, ordenar por monto distingue gastos de ingresos, y un filtro nuevo muestra solo ingresos y reembolsos', type: 'improvement' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Una tarjeta pagada con céntimos de arrastre deja de aparecer en Cuentas por Pagar con saldo 0.00', type: 'fix' },
    ],
  },
  {
    version: '7.7',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importación más fiable: CSV con separador ; o coma, archivos Latin-1, columna Importe respetada en Excel, y las filas descartadas se ven con su motivo', type: 'improvement' },
      { icon: <Tag className="h-4 w-4" />, text: 'Cada categoría sugerida muestra por qué (historial exacto, regla o parecido); las reglas ganan a las adivinanzas y se pueden crear desde el propio preview', type: 'feature' },
      { icon: <Bug className="h-4 w-4" />, text: 'Si la importación falla, el preview permanece abierto; si va bien, un aviso indica cuántas transacciones se guardaron y las suscripciones del móvil quedan al día', type: 'fix' },
    ],
  },
  {
    version: '7.6',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Alertas en el Resumen móvil: las activas se muestran arriba del patrimonio (solo lectura)', type: 'feature' },
      { icon: <Bug className="h-4 w-4" />, text: 'Gasto inusual: se evalúa el último mes cerrado (el mes en curso aún no está importado), y un pago anual "vencido" solo alerta si venció en un mes ya importado', type: 'fix' },
      { icon: <Zap className="h-4 w-4" />, text: 'Suscripción que sube de precio: se comparan ciclos de cobro, no cargos sueltos; un cambio de plan a mitad de ciclo también avisa', type: 'improvement' },
    ],
  },
  {
    version: '7.5',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Suscripciones: la frecuencia se calcula con la mediana de los intervalos y un cargo de cambio de plan ya no la vuelve "Irregular"; las frecuencias editadas a mano se respetan siempre', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'La detección de suscripciones es una función compartida con tests y hace una fracción de las consultas de antes', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'El próximo pago se recalcula siempre desde el último cargo real; frecuencias Semanal y Trimestral disponibles al editar', type: 'fix' },
    ],
  },
  {
    version: '7.4',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Perfil, pendientes, inversiones, tipos, reglas, criptomonedas, omisiones de pago, tipos de cambio y alertas pasan por la misma caché que cuentas y transacciones: muchas menos peticiones y listas que se actualizan solas al guardar', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'Cambiar la divisa preferida se refleja en toda la app sin recargar', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'El saldo de las cuentas vinculadas a inversiones se refresca al importar movimientos', type: 'fix' },
    ],
  },
  {
    version: '7.3',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Limpieza interna: se retira código de la antigua detección móvil en las páginas de escritorio y la tabla financial_health_history, que nada usaba', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Helpers de fecha (local y UTC) con tests para escribir fechas a la base de datos sin desfases', type: 'improvement' },
    ],
  },
  {
    version: '7.2',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Bug className="h-4 w-4" />, text: 'Cuentas por Pagar: recurrentes y préstamos ya no desaparecen a mitad de mes; su actividad se juzga contra el cierre del último mes importado, no contra hoy', type: 'fix' },
      { icon: <Bug className="h-4 w-4" />, text: 'Las fechas de suscripciones ya no se muestran un día antes (parseo en hora local)', type: 'fix' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Suscripciones en el móvil: "Sin cargo desde…" (mes cerrado sin el cargo esperado), "Este mes" (aún sin importar) o próxima', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'Móvil: zona segura lateral y cascarón cargado bajo demanda', type: 'improvement' },
    ],
  },
  {
    version: '7.1',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Versión móvil de solo lectura (pantallas de menos de 768px): Resumen, Inversiones, Suscripciones, Por cobrar y Por pagar con letra grande, nav inferior y selector de divisa propio', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Las cuentas por pagar y el rendimiento de inversiones se calculan con funciones compartidas entre escritorio y móvil, con tests automáticos', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'En el móvil ya no aparece un instante la versión de escritorio al abrir la app', type: 'fix' },
    ],
  },
  {
    version: '7.0',
    date: 'Septiembre 2026',
    changes: [
      { icon: <Zap className="h-4 w-4" />, text: 'Alertas (en el menú, bajo Informes): pagos anuales a ≤15 días, suscripciones que suben de precio y categorías un 40% por encima de su media; se pueden descartar', type: 'feature' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Instalable como app (PWA): "Añadir a pantalla de inicio" en el móvil, con icono propio y arranque a pantalla completa', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Informe de Patrimonio Neto: evolución mensual de activos, pasivos y patrimonio reconstruida desde los movimientos', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Una sola caché de datos compartida por todas las pantallas: cambiar de página ya no vuelve a descargar todo', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Tests automáticos de los cálculos financieros (saldos, reembolsos, divisas, activos y pasivos)', type: 'improvement' },
      { icon: <Users className="h-4 w-4" />, text: 'App de un solo usuario: fuera gestión de usuarios, datos de muestra, tour de bienvenida, términos y "Acerca de"', type: 'improvement' },
      { icon: <Globe className="h-4 w-4" />, text: 'Solo en español; pantalla de acceso reducida al formulario', type: 'improvement' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Limpieza de ~4.000 líneas de código sin uso', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'El título "Ingresos vs Gastos" repetía "Últimos 12 Meses"', type: 'fix' },
    ],
  },
  {
    version: '6.6',
    date: 'Abril 2026',
    changes: [
      { icon: <Globe className="h-4 w-4" />, text: 'Divisa preferida: todos los cálculos, dashboard, reportes e inversiones se muestran en la moneda del perfil', type: 'feature' },
      { icon: <Shield className="h-4 w-4" />, text: 'Protección de categoría SIN ASIGNAR: no se puede editar ni eliminar', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Corrección de email del administrador master', type: 'fix' },
      { icon: <Users className="h-4 w-4" />, text: 'Ampliación de detección de columna Tarjetahabiente en importación (Amex y más variantes)', type: 'improvement' },
    ],
  },
  {
    version: '6.4',
    date: 'Abril 2026',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Onboarding guiado: tour interactivo con spotlight para nuevos usuarios', type: 'feature' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Dashboard móvil: solo KPIs, medias 12 meses y activos/pasivos', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'Changelog y Términos accesibles desde el sidebar', type: 'improvement' },
    ],
  },
  {
    version: '6.3',
    date: 'Abril 2026',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Gráficos interactivos en dashboard: dona clickeable con drill-down a transacciones', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Optimización de hooks: singleton cache en exchange rates, Map lookups O(1), limpieza de logs', type: 'improvement' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Dashboard móvil simplificado: solo KPIs y gráfica principal', type: 'improvement' },
      { icon: <Shield className="h-4 w-4" />, text: 'Términos y condiciones integrados', type: 'feature' },
      { icon: <Bug className="h-4 w-4" />, text: 'Corrección de navegación desde dona del dashboard al mes correcto', type: 'fix' },
    ],
  },
  {
    version: '6.2',
    date: 'Abril 2026',
    changes: [
      { icon: <Users className="h-4 w-4" />, text: 'Categorías, cuentas y reglas de clasificación por defecto para nuevos usuarios', type: 'feature' },
      { icon: <Tag className="h-4 w-4" />, text: 'Reglas de clasificación con filtro por cuenta (misma keyword, diferente cuenta → diferente categoría)', type: 'feature' },
      { icon: <Shield className="h-4 w-4" />, text: 'Protección de usuario master en administración', type: 'improvement' },
    ],
  },
  {
    version: '6.1',
    date: 'Marzo 2026',
    changes: [
      { icon: <Tag className="h-4 w-4" />, text: 'Motor de reglas de clasificación automática con coincidencia exacta/contiene y prioridad', type: 'feature' },
      { icon: <Upload className="h-4 w-4" />, text: 'Aplicación automática de reglas durante importación de estados de cuenta', type: 'feature' },
      { icon: <Tag className="h-4 w-4" />, text: 'Página dedicada para gestión de reglas de clasificación', type: 'feature' },
    ],
  },
  {
    version: '6.0',
    date: 'Febrero 2026',
    changes: [
      { icon: <Upload className="h-4 w-4" />, text: 'Importador inteligente de transacciones con IA para clasificación automática', type: 'feature' },
      { icon: <Upload className="h-4 w-4" />, text: 'Soporte de importación CSV y Excel con detección automática de formato', type: 'improvement' },
      { icon: <Bug className="h-4 w-4" />, text: 'Corrección de parsing de fechas en formato serial de Excel e ISO', type: 'fix' },
    ],
  },
  {
    version: '5.0',
    date: 'Enero 2026',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Análisis de categorías con gráficos Sunburst, Treemap y Barras Apiladas', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Top 10 categorías en dashboard con desglose de subcategorías y drill-down a transacciones', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Separación de activos y pasivos por divisa en dashboard', type: 'improvement' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Gráfico de ingresos vs gastos con media anual', type: 'improvement' },
      { icon: <Zap className="h-4 w-4" />, text: 'Paginación para carga de datos (+1000 registros)', type: 'fix' },
    ],
  },
  {
    version: '4.0',
    date: 'Septiembre - Diciembre 2025',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Informes: P&L, Balance General, Flujo de Efectivo, Activos y Pasivos', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Comparativo mensual de ingresos con análisis de tendencia', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Detección y gestión de suscripciones recurrentes', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Seguimiento de pagos anuales con predicción de próximo pago', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Sistema de reembolsos (ingresos en categorías de gasto = reembolso)', type: 'feature' },
      { icon: <Upload className="h-4 w-4" />, text: 'Importador de estados de cuenta bancarios (CSV/Excel)', type: 'feature' },
      { icon: <Bug className="h-4 w-4" />, text: 'Correcciones en cálculos de dashboard y reportes', type: 'fix' },
    ],
  },
  {
    version: '3.0',
    date: 'Agosto 2025',
    changes: [
      { icon: <Shield className="h-4 w-4" />, text: 'Administración de usuarios con roles (admin/user) y RLS', type: 'feature' },
      { icon: <Users className="h-4 w-4" />, text: 'Creación de usuarios por admin con email de bienvenida y magic link', type: 'feature' },
      { icon: <Sparkles className="h-4 w-4" />, text: 'Datos de ejemplo para nuevos usuarios con opción de limpiar', type: 'feature' },
      { icon: <Globe className="h-4 w-4" />, text: 'Criptomonedas: tracking de portfolio con precios en tiempo real', type: 'feature' },
      { icon: <Shield className="h-4 w-4" />, text: 'Migración completa a Supabase con autenticación y RLS', type: 'improvement' },
    ],
  },
  {
    version: '2.0',
    date: 'Julio 2025',
    changes: [
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Dashboard con balance general: Activos, Pasivos y Patrimonio Neto', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Tipos de cuenta: Banco, Tarjeta de Crédito, Efectivo, Inversiones, Bienes Raíces', type: 'feature' },
      { icon: <BarChart3 className="h-4 w-4" />, text: 'Gráficos interactivos con recharts (dona, líneas, barras)', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Score de salud financiera con consejos personalizados', type: 'feature' },
      { icon: <Globe className="h-4 w-4" />, text: 'Soporte multi-divisa (MXN, USD, EUR) con tasas de cambio', type: 'feature' },
    ],
  },
  {
    version: '1.0',
    date: 'Julio 2025',
    changes: [
      { icon: <Sparkles className="h-4 w-4" />, text: 'Versión inicial: gestión de transacciones, cuentas y categorías', type: 'feature' },
      { icon: <Zap className="h-4 w-4" />, text: 'Navegación fija inferior estilo app móvil', type: 'feature' },
      { icon: <Wallet className="h-4 w-4" />, text: 'Dashboard con resumen mensual e indicadores', type: 'feature' },
    ],
  },
];

const typeBadge = (type: 'feature' | 'fix' | 'improvement') => {
  switch (type) {
    case 'feature': return <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 text-[10px]">Nuevo</Badge>;
    case 'fix': return <Badge className="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300 text-[10px]">Fix</Badge>;
    case 'improvement': return <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 text-[10px]">Mejora</Badge>;
  }
};

/** Versión mostrada en la app: siempre la de la entrada más reciente del changelog. */
export const APP_VERSION = changelog[0].version;

export const Changelog = () => {
  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {changelog.map((entry) => (
          <div key={entry.version} className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-sm">v{entry.version}</Badge>
              <span className="text-sm text-muted-foreground">{entry.date}</span>
            </div>
            <div className="ml-2 border-l-2 border-muted pl-4 space-y-2">
              {entry.changes.map((change, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="text-muted-foreground mt-0.5 shrink-0">{change.icon}</span>
                  <span className="flex-1">{change.text}</span>
                  {typeBadge(change.type)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
