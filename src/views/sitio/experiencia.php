<?php
if (session_status() !== PHP_SESSION_ACTIVE) { session_start(); }
require_once dirname(__DIR__,3).'/includes/config.php';
$pagina = isset($_GET['ruta']) && is_string($_GET['ruta']) ? $_GET['ruta'] : 'mapa';
$usaMapa = in_array($pagina, ['mapa','evento','crear-evento','editar-evento'], true);
$vistaPrevia = $pagina==='perfil' && ($_GET['vista']??'')==='visitante';
$privadas = ['perfil','favoritos','comunidad','entradas','notificaciones','crear-evento','editar-evento','moderacion','publicaciones','control-acceso','estadisticas','cupones','colaboradores'];
if (in_array($pagina,$privadas,true) && !isset($_SESSION['user_id'])) { header('Location: index.php?ruta=login'); exit; }
if (in_array($pagina,['moderacion','publicaciones','control-acceso','estadisticas','cupones','colaboradores'],true)) {
    if ($pagina==='moderacion') exigirAdministracion();
    if (in_array($pagina,['control-acceso','estadisticas','cupones','colaboradores'],true)) {
        require_once dirname(__DIR__,3).'/src/models/eventos.php';
        try {
            $permiso=['control-acceso'=>'acceso','estadisticas'=>'estadisticas','cupones'=>'cupones','colaboradores'=>'equipo'][$pagina];
            eventoGestionable((int)filter_var($_GET['id']??0,FILTER_VALIDATE_INT),$permiso);
        } catch (RuntimeException $error) {
            if (!in_array($error->getCode(),[403,404],true)) throw $error;
            header('Location: index.php?ruta=menu');
            exit;
        }
    }
    if ($pagina==='publicaciones' && !tienePublicaciones()) {
        header('Location: index.php?ruta=menu');
        exit;
    }
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
}
$titulos = [
    'mapa' => 'Mapa', 'eventos' => 'Eventos', 'evento' => 'Evento',
    'perfil' => 'Perfil', 'favoritos' => 'Guardados',
    'comunidad' => 'Comunidad', 'entradas' => 'Entradas', 'notificaciones' => 'Avisos',
    'crear-evento' => 'Crear evento', 'editar-evento' => 'Editar evento',
    'colaboradores' => 'Gestión de colaboradores', 'cupones' => 'Cupones y descuentos', 'estadisticas' => 'Estadísticas del evento', 'control-acceso' => 'Asistentes y acceso', 'publicaciones' => 'Mis publicaciones', 'moderacion' => 'Moderación', 'usuario' => 'Usuario', 'lista' => 'Lista',
];
?>
<!DOCTYPE html>
<html lang="es" class="motion-reduce:scroll-auto">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <?= pestanaHtml($titulos[$pagina] ?? 'Home') ?>
    <meta name="description" content="Descubrí eventos de Colonia, guardá tus planes y compartí recuerdos con tu comunidad.">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <link rel="stylesheet" href="public/assets/map/leaflet.css">
    <?php if ($usaMapa): ?><link rel="stylesheet" href="public/assets/maplibre/maplibre-gl.css?v=5.24.2"><?php endif; ?>
</head>
<body class="iv-app <?= $vistaPrevia || in_array($pagina, ['crear-evento','editar-evento','moderacion'], true) ? '' : 'iv-con-navegacion' ?>" data-pagina="<?= htmlspecialchars($pagina) ?>">
    <a class="enlace-saltar" href="#contenido">Ir al contenido</a>
    <?php if ($vistaPrevia): ?>
        <script defer src="public/js/volver.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/volver.js') ?>"></script>
        <header class="iv-preview-bar">
            <span><?= iconoSvg('persona') ?> Vista de visitante</span>
            <a class="iv-btn-light" href="index.php?ruta=perfil" data-historial><?= iconoSvg('volver') ?> Volver a mi perfil</a>
        </header>
    <?php elseif ($pagina === 'moderacion'): ?>
        <div class="iv-espacio pb-0">
            <?php require __DIR__.'/../admin/navegacion.php'; ?>
        </div>
    <?php elseif (in_array($pagina,['perfil','publicaciones','control-acceso','estadisticas','cupones','colaboradores'],true)): ?>
        <div class="iv-espacio pb-0">
            <?php require dirname(__DIR__,3).'/includes/panelPersonal.php'; ?>
            <?php require dirname(__DIR__,3).'/includes/barraPanel.php'; ?>
        </div>
    <?php else: ?>
        <?php require dirname(__DIR__,3).'/includes/navegacion.php'; ?>
    <?php endif; ?>
    <main id="contenido" tabindex="-1" class="min-w-0">
        <div id="app-contenido" class="mx-auto max-w-7xl p-4 sm:p-6"><p role="status" class="iv-panel">Cargando iVento…</p></div>
        <noscript><p class="iv-panel">Activá JavaScript para explorar el mapa y usar las funciones interactivas. <a href="index.php?ruta=home">Volver al inicio</a>.</p></noscript>
    </main>
    <?php $mostrarNavegacionInferior = !$vistaPrevia && !in_array($pagina, ['crear-evento','editar-evento','evento','moderacion'], true); require dirname(__DIR__,3).'/includes/pie.php'; ?>
    <div id="aviso" role="status" aria-live="polite" class="iv-toast hidden"></div>
    <dialog id="dialogo" class="iv-dialog" aria-label="Acción de iVento"><form method="dialog"><button class="iv-icon ml-auto" aria-label="Cerrar diálogo"><?= iconoSvg('cerrar') ?></button></form><div id="dialogo-contenido"></div></dialog>
    <script src="public/assets/map/leaflet.js"></script>
    <?php if (in_array($pagina, ['eventos','evento','mapa','crear-evento','editar-evento','favoritos','lista','comunidad','entradas'], true)): ?><script src="public/js/catalogo.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/catalogo.js') ?>"></script><?php endif; ?>
    <?php if ($usaMapa): ?>
        <script src="public/assets/maplibre/maplibre-gl.js?v=5.24.2"></script>
        <script src="public/js/territorio.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/territorio.js') ?>"></script>
        <script src="public/js/mapa-base.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/mapa-base.js') ?>"></script>
    <?php endif; ?>
    <?php if (in_array($pagina, ['favoritos','lista','comunidad'], true)): ?>
        <script src="public/js/colecciones.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/colecciones.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='comunidad'): ?>
        <script src="public/js/comunidad.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/comunidad.js') ?>"></script>
    <?php endif; ?>
    <?php if (in_array($pagina, ['favoritos','lista'], true)): ?>
        <script src="public/js/guardados.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/guardados.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='mapa'): ?>
        <script src="public/js/mapa.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/mapa.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina === 'evento'): ?><script src="public/js/detalle-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/detalle-evento.js') ?>"></script><?php endif; ?>
    <?php if ($pagina === 'notificaciones'): ?>
        <script src="public/js/avisos.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/avisos.js') ?>"></script>
        <script src="public/js/configuracion-perfil.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/configuracion-perfil.js') ?>"></script>
        <script src="public/js/notificaciones.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/notificaciones.js') ?>"></script>
    <?php endif; ?>
    <?php if (in_array($pagina,['entradas','estadisticas'],true)): ?>
        <script src="public/js/pdf-imagen.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/pdf-imagen.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina === 'entradas'): ?>
        <script src="public/assets/qrcode.js"></script>
        <script src="public/js/entrada-pdf.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/entrada-pdf.js') ?>"></script>
        <script src="public/js/entradas.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/entradas.js') ?>"></script>
    <?php endif; ?>
    <?php if (in_array($pagina, ['crear-evento','editar-evento'], true)): ?>
        <script src="public/js/borrador-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/borrador-evento.js') ?>"></script>
        <script src="public/js/crear-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/crear-evento.js') ?>"></script><?php endif; ?>
    <?php if (in_array($pagina, ['perfil','usuario'], true)): ?>
        <script src="public/js/estadisticas-perfil.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/estadisticas-perfil.js') ?>"></script>
        <script src="public/js/secciones-perfil.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/secciones-perfil.js') ?>"></script>
        <script src="public/js/configuracion-perfil.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/configuracion-perfil.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='colaboradores'): ?>
        <dialog id="editor-equipo" class="iv-review" aria-labelledby="titulo-editor-equipo"></dialog>
        <script src="public/js/equipo.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/equipo.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='cupones'): ?>
        <dialog id="editor-cupon" class="iv-review" aria-labelledby="titulo-cupon"></dialog>
        <script src="public/js/cupones.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/cupones.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='estadisticas'): ?>
        <script src="public/js/estadisticas-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/estadisticas-evento.js') ?>"></script>
        <script src="public/js/informe-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/informe-evento.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='control-acceso'): ?>
        <dialog id="modo-puerta" class="iv-review" aria-labelledby="titulo-puerta"></dialog>
        <script src="public/js/control-acceso.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/control-acceso.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='publicaciones'): ?>
        <dialog class="iv-review" id="gestion-publicacion" aria-labelledby="titulo-gestion"></dialog>
        <script src="public/js/borrador-evento.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/borrador-evento.js') ?>"></script>
        <script src="public/js/publicaciones.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/publicaciones.js') ?>"></script>
    <?php endif; ?>
    <?php if ($pagina==='moderacion'): ?>
        <dialog class="iv-review" id="revision" aria-labelledby="titulo-revision"></dialog>
        <script src="public/js/moderacion.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/moderacion.js') ?>"></script>
    <?php endif; ?>
    <script src="public/js/categorias.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/categorias.js') ?>"></script>
    <script src="public/js/experiencia.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/experiencia.js') ?>"></script>
</body>
</html>
