<?php
session_start();
require_once dirname(__DIR__, 3) . '/includes/config.php';
exigirAdministracion();

$publicaciones = $pdo->query("SELECT COUNT(*) AS total,
    COUNT(CASE WHEN estado = 'Pendiente' THEN 1 END) AS pendientes,
    COUNT(CASE WHEN estado = 'Aprobado' THEN 1 END) AS aprobadas
    FROM Evento")->fetch(PDO::FETCH_ASSOC);
$comunidad = $pdo->query("SELECT
    (SELECT COUNT(*) FROM Usuario) AS usuarios,
    (SELECT COUNT(*) FROM Usuario WHERE rol = 'Organizador') AS organizadores,
    (SELECT COUNT(*) FROM Reporte WHERE estado IN ('abierto','revisando')) AS reportes")->fetch(PDO::FETCH_ASSOC);
$resumenes = [
    ['Eventos', 'calendario', [
        ['Pendientes de aprobación', $publicaciones['pendientes'], 'admin/eventos&amp;estado=Pendiente'],
        ['Publicaciones aprobadas', $publicaciones['aprobadas'], 'admin/eventos&amp;estado=Aprobado'],
        ['Todas las publicaciones', $publicaciones['total'], 'admin/eventos'],
    ]],
    ['Comunidad', 'comunidad', [
        ['Usuarios registrados', $comunidad['usuarios'], 'admin/usuarios'],
        ['Organizadores', $comunidad['organizadores'], 'admin/usuarios&amp;rol=Organizador'],
        ['Reportes sin resolver', $comunidad['reportes'], 'moderacion&amp;pendientes=1'],
    ]],
];
$subtituloPanel = 'Panel de administración';
$accionPanel = ['admin/eventos/crear', 'mas', 'Crear evento'];
$accesos = [
    ['admin/categorias', 'ajustes', 'Categorías', 'Organizá los tipos de eventos y publicaciones.'],
    ['admin/ubicaciones', 'pin', 'Ubicaciones', 'Gestioná los lugares y sus direcciones en el mapa.'],
    ['admin/cortes', 'mapa', 'Cortes de calle', CORTES_PUBLICOS ? 'Revisá las solicitudes de cortes de calle.' : 'Consultá y resolvé las solicitudes existentes.'],
];
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <?= pestanaHtml('Admin') ?>
    <link rel="stylesheet" href="public/css/admin.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
</head>
<body class="admin-page">
    <?php require __DIR__.'/navegacion.php'; ?>
    <?php require dirname(__DIR__, 3).'/includes/resumenPanel.php'; ?>
</body>
</html>
