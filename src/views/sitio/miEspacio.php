<?php
require_once dirname(__DIR__, 3).'/src/models/eventos.php';
require_once dirname(__DIR__,3).'/src/models/entradas.php';
$uid = usuarioActual();
if (!$uid) {
    header('Location: index.php?ruta=login');
    exit;
}
header('Cache-Control: no-store');
recordatorios();
$hoyEntradas=entradasParaHoy($uid);

require dirname(__DIR__, 3).'/includes/panelPersonal.php';
$subtituloPanel = $tituloPanel;
$accionPanel = ['eventos', 'calendario', 'Explorar eventos'];
$accesos = [
    ['mapa', 'mapa', 'Mapa de eventos', 'Descubrí qué hay cerca de vos.'],
    ['perfil', 'persona', 'Mi perfil', 'Revisá tus datos, intereses y logros.'],
    ['comunidad', 'comunidad', 'Comunidad', 'Encontrá personas y armá planes en grupo.'],
];
$accesos = array_merge($accesos, $gestion);
$pendientesEquipo=count(invitacionesEquipo($uid));
if ($pendientesEquipo) array_unshift($accesos,['notificaciones#invitaciones-equipo','comunidad','Invitaciones al equipo ('.$pendientesEquipo.')','Revisá los roles y respondé a las invitaciones pendientes.']);

// Mismas reglas de visibilidad que en Guardados, sin cargar las fichas completas.
$totales = consulta("SELECT
    (SELECT COUNT(*) FROM EventoFavorito f JOIN Evento e ON e.id_evento=f.id_evento
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento
        WHERE f.id_usuario=? AND ".condicionEventosVisibles().") AS guardados,
    (SELECT COUNT(*) FROM ListaEvento WHERE id_usuario=?) AS listas,
    (SELECT COUNT(*) FROM Entrada t JOIN Evento e ON e.id_evento=t.id_evento WHERE t.id_usuario=?) AS entradas,
    (SELECT COUNT(*) FROM MiembroGrupo WHERE id_usuario=?) AS grupos,
    (SELECT COUNT(*) FROM RelacionUsuario WHERE destino=? AND tipo='seguir') AS seguidores",
    [$uid, $uid, $uid, $uid, $uid])->fetch(PDO::FETCH_ASSOC);
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="robots" content="noindex, nofollow">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <?= pestanaHtml('Mi espacio') ?>
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
</head>
<body class="iv-app iv-con-navegacion" data-pagina="menu">
    <a class="enlace-saltar z-[1200]" href="#contenido">Ir al contenido</a>
    <div class="iv-espacio">
        <?php
        require dirname(__DIR__, 3).'/includes/barraPanel.php';
        $resumenes = [
            ['Mis planes', 'calendario', [
                ['Eventos guardados', $totales['guardados'], 'favoritos#guardados'],
                ['Mis listas', $totales['listas'], 'favoritos'],
                ['Mis entradas', $totales['entradas'], 'entradas', $hoyEntradas],
            ]],
            ['Mi comunidad', 'comunidad', [
                ['Mis grupos', $totales['grupos'], 'comunidad#grupos'],
                ['Seguidores', $totales['seguidores'], 'perfil'],
                ['Notificaciones sin leer', $avisosPanel, 'notificaciones'],
            ]],
        ];
        require dirname(__DIR__, 3).'/includes/resumenPanel.php';
        ?>
    </div>
    <?php $mostrarNavegacionInferior = true; require dirname(__DIR__, 3).'/includes/pie.php'; ?>
</body>
</html>
