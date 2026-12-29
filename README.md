# iVento - Plataforma de Eventos Local

Plataforma para descubrir y compartir eventos en el departamento de Colonia, Uruguay.

## Cómo empezar en XAMPP

1. Guardá el proyecto en `htdocs/PHP/iVento` e iniciá Apache y MySQL.
2. Solo para una instalación nueva, importá `database/database.sql` en phpMyAdmin.
   Revisá la conexión local de `database/db.php`. No publiques credenciales.
3. Para instalar o actualizar las funciones, ejecutá `php tools/actualizar-base.php`
   desde la raíz con PHP 8.2. Hacé un respaldo antes de actualizar una base con datos.
4. Abrí [iVento local](http://localhost/PHP/iVento/). Para el envío de correo
   usá la plantilla `database/correo.ejemplo.php` y guardala como `correo.local.php`.

## Cómo se organiza el proyecto

Para seguir una petición, empezá por `index.php?ruta=eventos`. La entrada de la
raíz carga `public/index.php` y mantiene las direcciones relativas en XAMPP y en el hosting.

| Carpeta | Qué buscar |
| --- | --- |
| `public/` | Entrada del sitio, CSS compilado, JavaScript, imágenes y mapas |
| `src/routes/` | Asociación entre direcciones y páginas |
| `src/controllers/` | PageController para páginas y api.php para datos y acciones |
| `src/models/` | Consultas SQL y reglas de cada función |
| `src/views/` | Plantillas PHP y HTML |
| `src/styles/` | Estilos que se editan antes de compilar Tailwind |
| `includes/` | Navegación, pie, configuración y utilidades compartidas |
| `database/` | Conexión, esquema y datos de demostración |
| `assets/` | Originales y diseños anteriores que se conservan para el equipo |
| `tools/` | Actualizaciones y herramientas de consola |
| `tests/` | Pruebas y registro de comprobaciones anteriores |

## Colaboradores de un evento

Desde Mis publicaciones abrí el equipo de un evento. El titular o un administrador
puede invitar a una cuenta existente y ajustar sus permisos. La invitación se
responde desde Notificaciones. Cada permiso se comprueba en el servidor para ese
evento. Al suspender o quitar a alguien pierde el acceso delegado.
El historial registra las acciones nuevas. Para probarlo ejecutá
`php tests/seguridad.php --publicaciones` en una instalación de desarrollo y
`node tests/frontend.cjs` para comprobar el JavaScript.

## Responsive con Tailwind CSS CLI

Se usa Tailwind CSS 4.3.3 con la CLI oficial independiente para Windows x64.
No requiere Node.js, npm ni un servidor adicional: Apache sigue sirviendo el PHP.

Desde la terminal de VS Code, en la raíz del proyecto:

```powershell
# Solo al preparar otra copia del proyecto:
.\tailwind.cmd install

# Compilar el CSS para usarlo o publicarlo:
.\tailwind.cmd build

# Mientras editás las vistas (Ctrl+C para detener):
.\tailwind.cmd watch
```

El instalador descarga la versión fijada desde el repositorio oficial y comprueba
su SHA256. El ejecutable local `tools/tailwindcss.exe` se excluye de Git.
El archivo compilado `public/css/tailwind.css` sí se incluye al publicar el sitio.

- `src/styles/tailwind.css`: entrada, fuentes de clases y puntos de corte.
- `src/views/`: clases responsive en las vistas PHP, incluyendo el HTML generado
  por JavaScript en el mapa. Escribí siempre las clases completas.
- `public/css/styles.css` y `admin.css`: colores, tipografía y estilos propios,
  en la capa `components` para que las utilidades de Tailwind puedan prevalecer.
- `public/css/tailwind.css`: resultado generado. No editar directamente.

Para conservar los tamaños anteriores, `sm` empieza en 601 px, `md` en 801 px
y `lg` en 981 px. Por ejemplo, `max-sm:flex-col` apila hasta 600 px y
`max-md:grid-cols-1` muestra una columna hasta 800 px (anchos enteros).
Estos puntos de corte son propios de iVento, distintos de los predeterminados.

Las reglas responsive manuales de ambos CSS se reemplazaron por utilidades.
La preferencia de movimiento reducido usa `motion-reduce:scroll-auto`.
Se omite Preflight para conservar la apariencia de formularios y Leaflet.
Los estilos de la biblioteca Leaflet se mantienen sin modificaciones.
Después de agregar o cambiar clases, compilá y recargá la página.

Documentación: https://tailwindcss.com/docs/installation/tailwind-cli

## Funciones adaptadas de la copia del profesor

La aplicación sigue usando PHP, MySQL, HTML y JavaScript sin React ni JSX.
El mapa, las tarjetas, el perfil y los menús toman como referencia las imágenes
de iVento. Los colores nuevos y los componentes se compilan con Tailwind.
Se conservan el inicio, el registro, el editor de datos personales, los roles y
el panel de administración existentes.

| Área | Funciones disponibles |
| --- | --- |
| Explorar | Mapa vectorial, panel deslizable, eventos agrupados, filtros por fecha, precio, zona y distancia, recorridos y navegación al detalle. |
| Organizar | Crear, editar, duplicar y cancelar; portada; cupos; invitaciones privadas; colaboradores; repetición semanal o mensual de cuatro fechas. |
| Participar | Favoritos, listas compartibles, Voy/Me interesa, lista de espera, confirmación de asistencia por distancia y horario, comentarios, estrellas y galería. |
| Comunidad | Perfil, intereses, seguimiento y bloqueo, publicaciones de personas seguidas, grupos por invitación, puntos e insignias. |
| Gestión | Avisos internos, preferencias, reportes y moderación, estadísticas y exportación de asistentes a CSV. |
| Entradas | Entradas gratuitas o de demostración, cupones, QR local y validación de un único uso por el organizador. |

Las publicaciones de organizadores pasan por aprobación. Una edición vuelve a
revisión; los administradores publican aprobadas. Una serie crea cuatro eventos
independientes: editar una fecha no modifica las otras. Los visitantes pueden
explorar publicaciones públicas aprobadas; las acciones personales requieren sesión.

### Preparar otra copia

Con la base original importada y la conexión de `database/db.php` configurada:

```powershell
C:\xampp\php\php.exe tools\actualizar-base.php
.\tailwind.cmd build
```

La actualización ejecuta `database/funciones_sociales.sql` y agrega las tablas
nuevas sin borrar las originales. En esta instalación local ya se ejecutó.

### Mis publicaciones

Desde Mi espacio → Gestión, cada organizador o administrador ve sus publicaciones
y colaboraciones. Los colaboradores acceden a las que tienen asignadas. Solo la
persona que organiza y los administradores pueden modificar el equipo.
Los indicadores filtran por estado. En Gestionar se pueden consultar asistentes,
descargar el CSV y usar las acciones disponibles según los permisos.

Borradores muestra cambios locales de la cuenta en el navegador actual.
Podés iniciar varias publicaciones desde este panel y retomar cada una por separado.
Para otra instalación, ejecutá `tools/actualizar-base.php` para crear
`RechazoEvento`. Administración pide un motivo al rechazar y el organizador
puede corregir la publicación y reenviarla a revisión.

Probá los permisos y cambios de estado con `php tests/seguridad.php --publicaciones`.

### Cupones y descuentos

Desde Mis publicaciones → Gestionar, el detalle o las estadísticas de un
evento, el organizador, sus colaboradores y Administración pueden crear,
duplicar, editar y pausar cupones. Los vencimientos usan la hora de Uruguay.
La duplicación genera un código nuevo y empieza con cero usos. El canje se
registra al emitir una entrada de demostración y no genera cobros.

Para actualizar una instalación existente, ejecutá `php tools/actualizar-cupones.php`
o la actualización general. El historial guarda el código, el porcentaje y los
importes de cada nuevo canje. Los usos previos se conservan en el contador y se
identifican por separado en los informes porque no tienen un importe registrado.

### Estadísticas de los eventos

Desde Mis publicaciones → Gestionar → Estadísticas o el detalle del evento,
el organizador, sus colaboradores y Administración pueden consultar los totales.
Las visitas se cuentan una vez por sesión y día. Los guardados y las valoraciones
reflejan el estado actual. La asistencia se calcula dividiendo las entradas
validadas entre las emitidas. Las respuestas «Voy» se muestran por separado.

El período de 7 días, 30 días o todo el historial se aplica a la actividad
y a sus series en PDF y CSV, con fecha y hora de Uruguay. A partir de 91 días
los gráficos diarios se agrupan por mes. El CSV conserva el detalle diario.
Los informes omiten los datos de asistentes, comentarios, fotos y códigos de
entradas. Los importes en UYU son de demostración.

### Asistentes y control de acceso

Desde Mis publicaciones → Gestionar → Asistentes y acceso o la ficha del evento,
el organizador, los colaboradores asignados y Administración pueden consultar
la lista, descargar el CSV y abrir Modo puerta. La lista reúne las respuestas
«Voy», la espera y los titulares de entradas. El cupo reservado se calcula con
entradas emitidas. El historial de ingresos usa la hora de validación de la
entrada en Uruguay. La confirmación por ubicación se mantiene separada.

La cámara necesita permiso y HTTPS o localhost. El lector usa jsQR 1.4.0
(Apache 2.0, licencia en `public/assets/jsqr/LICENSE`) en un trabajador local.
Los fotogramas quedan en el dispositivo. Para validar por cámara o con el
código manual se necesita conexión al servidor. Una lectura válida consume
la entrada. Pulsá «Escanear siguiente» para continuar. La pantalla puede
mantenerse encendida si el navegador lo permite.

Probá los permisos y la validación con `php tests/entradas.php` y los QR
con `node tests/frontend.cjs`.

### Moderación

Administración → Comunidad → Reportes de la comunidad permite filtrar por
estado, contenido y fechas de Uruguay. Los contadores respetan el tipo y
las fechas elegidos. «Sin resolver» incluye los abiertos y los que están en revisión.

Al actualizar otra instalación, ejecutá `tools/actualizar-base.php` para crear
`RevisionReporte`. El historial comienza con las revisiones nuevas y se conserva
mientras exista el reporte. Cada decisión requiere un motivo interno.
Ocultar una foto o comentario cambia su visibilidad. Retirar un evento
lo devuelve a aprobación pendiente. Cambiar el estado del reporte por sí
solo no modifica la publicación.

Para comprobar los permisos, las vistas previas y el historial en desarrollo,
ejecutá `php tests/seguridad.php --moderacion`. La prueba crea datos temporales
y los retira al terminar.
Abrir `http://localhost/PHP/iVento/index.php?ruta=mapa` con Apache y MySQL
encendidos. Las imágenes subidas se guardan en `public/img/eventos`.

### Mapa de eventos

El explorador, la ficha del evento, el formulario de creación y edición y el mapa administrativo
utilizan MapLibre GL JS 5.24.2, distribuido con su licencia en
`public/assets/maplibre`. Los estilos Dark y Positron se cargan desde
[OpenFreeMap](https://openfreemap.org/) y se adaptan al tema de iVento en
`public/js/mapa-base.js`. El navegador descarga la cartografía de la zona
visible. El servicio público requiere conexión y no garantiza disponibilidad.
Si falla el inicio del mapa vectorial o el navegador no admite WebGL, se
utilizan Leaflet y las teselas de OpenStreetMap en las cuatro vistas.
En la ficha, el mapa encuadra el evento y su recorrido. El botón del pin
recupera ese encuadre y la rueda permite seguir leyendo la página.

En `public/js/mapa.js` se gestionan los filtros, el panel móvil, los
marcadores y el regreso desde la ficha. La aplicación maneja pares
`[latitud, longitud]` y el adaptador los invierte para MapLibre.
El explorador pide el GPS al usar los controles de proximidad. En el editor,
«Usar mi ubicación» coloca un pin que queda en el borrador y, al confirmar,
en la publicación. Las pruebas se ejecutan con `node tests/frontend.cjs` y
`php tests/territorio.php`.

Desde Capas del mapa se puede elegir «Ver todo Uruguay». El cliente y PHP
comprueban el pin, los vértices y los cruces de cada tramo con el mismo
anillo terrestre en `public/data/uruguay.geojson`. Es una referencia
cartográfica, con posibles diferencias en costas, muelles e islas.
La validación también se aplica al duplicar. Los registros previos se conservan.

El contorno proviene de [geoBoundaries gbOpen URY-ADM0-38943091](https://www.geoboundaries.org/api/current/gbOpen/URY/ADM0/),
OpenStreetMap y Wambacher, datos de 2017 redondeados a siete decimales.
© [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright).
La base geográfica derivada se distribuye bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Las etiquetas departamentales y parte de los centros de localidad provienen
de [GeoNames](https://www.geonames.org/export/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

### Privacidad del perfil

Al desplegar esta versión, ejecutá `tools/actualizar-base.php` para crear
`PrivacidadPerfil`. La vista de visitante y el perfil público usan la misma
respuesta filtrada. La ciudad y la cantidad de asistencias empiezan ocultas.
Desactivar los seguimientos impide los nuevos y conserva los anteriores.

Apache debe aplicar el `.htaccess` de la raíz. Bloquea la descarga directa
de los archivos `foto-*.jpg`, `foto-*.png` y `foto-*.webp` de la galería.
La API comprueba el acceso al evento y la privacidad antes de servir la foto.
Las portadas de eventos y los avatares mantienen sus rutas habituales.
Para comprobar el comportamiento con datos temporales, ejecutá
`php tests/privacidad.php` en la instalación local con MariaDB.

### Dónde leer el código

- `src/views/sitio/experiencia.php`: estructura común de las vistas nuevas.
- `includes/navegacion.php`: encabezado y accesos compartidos.
- `public/js/experiencia.js`: dibuja las pantallas y atiende botones y formularios.
- `src/controllers/api.php`: recibe peticiones y comprueba sesión, permisos y CSRF.
- `src/controllers/guardar-evento.php`: validaciones y guardado de publicaciones.
- `src/models/eventos.php`: consultas y funciones comunes.
- `public/js/tema.js`: cambio de tema y cookie.

### Cookie de claro y oscuro

El selector del pie ofrece sistema (monitor), claro (sol) y oscuro (luna), con
una transición breve que respeta la preferencia de movimiento reducido. Sistema
sigue los cambios de apariencia del dispositivo. La cookie `ivento_tema` guarda
`sistema`, `claro` u `oscuro`, dura un
año y se comparte entre las páginas del sitio. No guarda contraseñas. El campo
antiguo `PerfilUsuario.tema` se conserva por compatibilidad, pero ya no decide
el tema. La sesión de PHP continúa usando su propia cookie de acceso.

### Alcance de los servicios externos

Los pagos son una **demostración**: se calcula el importe y se genera la entrada,
pero no se cobra dinero ni se conecta una pasarela. Los avisos funcionan dentro
del sitio; la preferencia de correo prepara registros en `CorreoPendiente`,
sin enviarlos. El SMTP de seguridad sí envía códigos y enlaces; los avisos sociales
todavía necesitan un proceso que despache esa cola.
Los recordatorios se preparan al consultar el sitio, no mediante un servicio
permanente. La ayuda para escribir descripciones es una plantilla local.

La ubicación requiere permiso del navegador y HTTPS fuera de localhost. El
servidor comprueba distancia y horario con las coordenadas recibidas, pero no
puede certificar que el GPS no haya sido simulado. Las teselas del mapa necesitan
Internet. El cupo de participación y las entradas se administran por separado;
no equivalen a un sistema de venta con reservas de pago.

La [muestra original](tests/presentacion-demo.md) corresponde a octubre de 2026.
La nueva se define en `database/demo-colonia.json`. El comando `php tools/demo-colonia.php`
genera SQL con 25 eventos ficticios de Equipo iVento · Demo y fechas relativas a Uruguay.
No se conecta a la base. Importar el resultado **reemplaza los eventos y sus interacciones**.
Usalo únicamente en la muestra con un respaldo verificado, las tablas actualizadas y
los cuatro perfiles ficticios originales. El ensayo `php tests/verificar-demo.php` crea
una base temporal y comprueba dos cargas seguidas y la conservación de las cuentas.

### Verificación local

```powershell
C:\xampp\php\php.exe tests\funciones.php
```

La prueba usa Apache por HTTP, crea cuatro cuentas temporales y publicaciones
propias, verifica 148 condiciones y retira sus datos. No ejecutar en una base de
producción. El usuario que ejecuta PHP debe poder borrar los archivos subidos
por Apache. `--preparar` conserva los datos para inspección visual y `--limpiar`
los retira. Las credenciales temporales quedan en la carpeta temporal del sistema,
no en el repositorio.

`tests/responsive.html` permite revisar las pantallas en un marco de 320 a 1280 px
sin instalar extensiones. También se comprobaron formularios, QR, navegación y
persistencia del tema en Brave. Esto no sustituye una prueba en un teléfono físico.

El generador QR local es [qrcode-generator de Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator),
con licencia MIT y aviso conservado en `public/assets/qrcode.js`. SHA256 de esta copia:
`79ec86f82856005b1c887905cfccfcfbec3821ca61c7fd5a952faa5f778f791c`.

### Ajustes de diseño móvil

El encabezado conserva el mismo morado en ambos temas. Ingreso y registro
intercambian los logos existentes según el fondo. El pie compartido está en
`includes/pie.php`; el editor de perfil usa los mismos campos y botones que las
vistas nuevas. La flecha del mapa pliega las tarjetas y amplía el mapa sin perder
los filtros; una segunda pulsación las restaura.

### Creación de publicaciones por pasos

El creador y la edición usan tres pasos en `public/js/crear-evento.js`.
El plan, la fecha y el acceso y la ubicación se pueden corregir desde el resumen.
«Revisar» valida todos los pasos. El envío requiere confirmar en el resumen.
La vista previa es lateral en PC y se abre desde la barra de acciones en móvil.
La calle o referencia es opcional y se encuentra en «Agregar indicaciones».
El lugar, la localidad y el pin siguen siendo obligatorios en el formulario.

`public/js/borrador-evento.js` usa IndexedDB por cuenta y publicación.
El borrador incluye la portada y el recorrido, se recupera en el mismo navegador
y se elimina tras un guardado exitoso o al elegir «Descartar». La separación
por cuenta no impide el acceso local a los datos del navegador en equipos compartidos.

El mapa se inicializa al abrir el paso de ubicación. Se amplía en un diálogo
y acepta zoom con rueda, botones y gestos. El pin se coloca con un toque o
se arrastra. La latitud (Y) y la longitud (X) se muestran como texto.
El recorrido permite deshacer y limpiar puntos, con un límite de 300.
El PNG original está en `public/img/ivento-pin.png` y se muestra a 72 px
con el anclaje ajustado a la punta y sus márgenes transparentes.

PHP y JavaScript limitan las fechas a hoy–un año, con horario de Uruguay. La
finalización debe ser igual o posterior al inicio y todas las repeticiones deben
quedar dentro del rango. Una edición puede conservar las fechas históricas del
evento original; una copia de un evento pasado se traslada a hoy y conserva su
duración. No se alteran automáticamente los eventos existentes.

La ciudad se guarda en EventoExtra. Ejecutar `tools/actualizar-base.php` al
trasladar el proyecto a otra instalación: agrega la columna sin borrar datos.

`includes/ciudades.php` ofrece al creador 75 localidades de Colonia, agrupando
alias del [catálogo IDE por localidad](https://catalogodatos.gub.uy/dataset/ide-calles-por-localidad-y-departamento)
(2020) y conservando las ciudades del perfil. `public/data/centros-colonia.json`
reúne puntos orientativos del perfil, medianas de los ejes de calles de IDE
y centros de GeoNames. Para Bonjour se usó una [referencia postal](https://codigopostalcp.com/uy/colonia/bonjour/).
Para Costa de Rosario se tomó Rosario como referencia regional. Los centros
de Tomás Bell y Rincón del Rey son aproximaciones postales. En estos cuatro
casos se abre una vista más amplia y siempre se pide marcar el lugar exacto.
`public/data/calles-juan-lacaze.json` contiene los 126 nombres únicos registrados
para Juan Lacaze en [Ejes de vías de circulación de IDE](https://catalogodatos.gub.uy/dataset/ide-ejes-vias-circulacion/resource/30753553-53ea-41d8-bd5e-3fce387777d4),
descargados el 16/10/2026. Datos abiertos de Uruguay, con atribución a IDE;
[licencia del catálogo](https://catalogodatos.gub.uy/dataset/ide-ejes-vias-circulacion).
Se excluyen códigos técnicos de vías sin nombre, se decodifica el CSV de Colonia
como Windows-1252 y se deduplican sus tramos por nombre. El buscador funciona
localmente, ignora mayúsculas y acentos, y admite teclado. No garantiza nuevas
denominaciones posteriores al catálogo: siempre permite escribir una dirección
no listada y agregar número o esquina. Elegir una calle no geocodifica su número;
la ubicación precisa se marca en el mapa.

El acceso Nuevo evento de Administración redirige al mismo creador. El editor
administrativo conserva la aprobación/rechazo y aplica el mismo rango de fechas;
sus coordenadas también se muestran como texto y usan el pin nuevo.

### Revisión general del 17/10/2026

El detalle de los errores corregidos, las pruebas y las limitaciones pendientes
está en [tests/revision-proyecto.md](tests/revision-proyecto.md). Los formularios
PHP incluyen un token de sesión; administración consulta el rol vigente antes
de permitir cambios. Las pruebas de integración incluyen estas comprobaciones.

### Seguridad e ingreso en dos pasos

Desde Perfil → Seguridad y acceso se puede verificar el correo y activar un código
por correo después de la contraseña. Incluye límites de intentos, vencimiento,
reenvío y códigos de recuperación de un solo uso. Se conservan las cuentas existentes.

La configuración privada para el Gmail del proyecto está en `database/correo.local.php`
(no se sube a Git); la plantilla sin clave es `database/correo.ejemplo.php`.
Al trasladar esta versión, ejecutar `tools/actualizar-base.php` antes de usarla.
Instrucciones, límites y 55 pruebas adicionales en
[tests/seguridad-correo.md](tests/seguridad-correo.md).

Desde Ingresar también está **Olvidé mi contraseña**: enlace de 15 minutos y un solo
uso. Cambiar la contraseña revoca sesiones y conserva el ingreso en dos pasos.
Sus 30 pruebas adicionales se ejecutan con `php tests/seguridad.php --recuperacion`.
Al publicar, configurar `url_base` en `database/correo.local.php` con la URL HTTPS
real del proyecto (o usar `IVENTO_URL_BASE`).

El catálogo Eventos pagina de a 12 y filtra desde SQL. El ranking calcula puntos
antes de limitar los resultados a diez perfiles. La suite general contiene 191
comprobaciones, incluidas privacidad y paginación.

La revisión del 28–29/10/2026 está documentada en
[tests/revision-20261029.md](tests/revision-20261029.md): errores corregidos,
pruebas de regresión y comprobaciones móviles. La integración posterior de Bruno,
los iconos SVG locales y el modo oscuro están documentados en
[tests/diseno-bruno-20261029.md](tests/diseno-bruno-20261029.md).
`tests/` y `tools/` bloquean el acceso web; sus pruebas y herramientas se ejecutan
desde la terminal. Los informes se leen como archivos locales o en el repositorio.

Para respaldar datos e imágenes en XAMPP: `powershell -NoProfile -File tools/respaldar.ps1`.
Guarda el ZIP fuera del servidor web, en Documentos/iVento-respaldos, y comprueba
una restauración temporal. Ver [la guía de respaldo](tests/revision-proyecto.md#respaldo-antes-de-publicar).

### Publicación y archivos privados

El código publicado usa una conexión de ejemplo para XAMPP en `database/db.php`.
En el hosting debe conservarse su conexión propia y configurarse el correo con
`database/correo.ejemplo.php` como plantilla. Nunca reemplazar esos ajustes privados
al actualizar los archivos del sitio. No se versionan claves SMTP, fotos cargadas
por usuarios, respaldos ZIP ni capturas locales de pruebas.

El estado del despliegue y las verificaciones se registran en
[tests/publicacion-hosting.md](tests/publicacion-hosting.md). Los datos reales de
MySQL se respaldan aparte: un commit de GitHub no copia la base del hosting.

## Cortes de calle

En `includes/config.php`, `CORTES_PUBLICOS = false` deja la gestión de solicitudes existentes en `admin/cortes` exclusivamente para el rol Administrador. Los recorridos de eventos siguen activos. Cambiar a `true` y recargar reactiva el acceso municipal, las solicitudes y los cortes aprobados vigentes en el mapa. No requiere migraciones.
