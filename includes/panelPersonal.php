<?php
if (empty($_SESSION['user_id'])) {
    return;
}
$inicioPanel = 'menu';
$tituloPanel = 'Mi espacio';
$ciudadPanel = ciudadPerfilActual();
$gruposPanel = [
    'Explorar' => [['eventos', 'calendario', 'Eventos'], ['mapa', 'mapa', 'Mapa de eventos']],
    'Mis planes' => [
        ['favoritos#guardados', 'corazon', 'Eventos guardados'],
        ['favoritos', 'estrella', 'Mis listas'],
        ['entradas', 'entrada', 'Mis entradas'],
    ],
    'Comunidad' => [
        ['comunidad', 'comunidad', 'Ver comunidad'],
        ['comunidad#grupos', 'persona', 'Mis grupos'],
    ],
];
$gestion = [];
if (tienePublicaciones()) {
    $gestion[] = [
        'publicaciones',
        'archivo',
        'Mis publicaciones',
        'Administrá tus publicaciones, colaboraciones y borradores.',
    ];
}
if (in_array($_SESSION['rol'], ['Organizador', 'Administrador'], true)) {
    $gestion[] = [
        'crear-evento',
        'mas',
        'Crear publicación',
        'Publicá un evento, negocio o emprendimiento.',
    ];
}
if ($_SESSION['rol'] === 'Administrador') {
    $gestion[] = ['admin', 'ajustes', 'Administración', 'Gestioná publicaciones y usuarios.'];
    $gestion[] = ['moderacion', 'escudo', 'Moderación', 'Revisá los reportes de la comunidad.'];
}
if (CORTES_PUBLICOS && $_SESSION['rol'] === 'AutoridadMunicipal') {
    $gestion[] = ['admin/cortes', 'mapa', 'Cortes de calle', 'Revisá las solicitudes de cortes de calle.'];
}
if ($gestion) {
    $gruposPanel['Gestión'] = $gestion;
}
