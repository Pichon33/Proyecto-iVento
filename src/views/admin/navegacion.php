<?php
// Las vistas validan el rol antes de incluir la navegación.
if (($_SESSION['rol'] ?? '') !== 'Administrador') { return; }
$inicioPanel = 'admin';
$tituloPanel = 'Administración';
$gruposPanel = [
    'Eventos' => [
        ['admin/eventos', 'calendario', 'Todos los eventos'],
        ['admin/eventos/crear', 'mas', 'Crear evento'],
        ['admin/categorias', 'ajustes', 'Categorías'],
        ['admin/ubicaciones', 'pin', 'Ubicaciones'],
    ],
    'Comunidad' => [
        ['admin/usuarios', 'comunidad', 'Usuarios'],
        ['moderacion', 'escudo', 'Reportes de la comunidad'],
    ],
    'Gestión' => [
        ['admin/cortes', 'mapa', 'Cortes de calle'],
        ['home', 'brujula', 'Ver sitio público'],
    ],
];
require dirname(__DIR__, 3).'/includes/barraPanel.php';
