<?php
$sesionIniciada = isset($_SESSION['user_id']);
$ciudadPerfil = ciudadPerfilActual();
$mostrarCiudad = $ciudadPerfil !== null;
$rutaActual = $route ?? 'home';
$idRetorno = $rutaActual==='evento' ? (int)filter_var($_GET['id']??0,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]) : 0;
$eventoRetorno = $idRetorno ? '&amp;evento='.$idRetorno : '';
$puedeCrear = in_array($_SESSION['rol'] ?? '', ['Administrador','Organizador'], true);
$principales = ['mapa'=>'Mapa', 'eventos'=>'Eventos'];
if ($sesionIniciada) {
    $principales += ['comunidad'=>'Comunidad', 'favoritos'=>'Guardados'];
    $opciones = ['mapa'=>'Mapa', 'eventos'=>'Eventos', 'menu'=>'Mi espacio', 'comunidad'=>'Comunidad', 'entradas'=>'Mis entradas'];
    if (tienePublicaciones()) { $opciones['publicaciones']='Mis publicaciones'; }
    if ($puedeCrear) { $opciones['crear-evento'] = 'Crear publicación'; }
    $opciones['perfil'] = 'Mi perfil';
    if ($_SESSION['rol'] === 'Administrador') { $opciones['admin'] = 'Administración'; }
} else {
    $opciones = ['login'=>'Ingresar', 'registro'=>'Crear cuenta'] + $principales;
}
if ($rutaActual !== 'favoritos' || empty($_GET['id'])) {
    unset($principales[$rutaActual], $opciones[$rutaActual]);
}
?>
<script defer src="public/js/volver.js?v=<?= filemtime(dirname(__DIR__).'/public/js/volver.js') ?>"></script>
<header class="iv-header">
    <div class="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 <?= $mostrarCiudad ? 'max-[400px]:gap-1 max-[400px]:px-2' : '' ?>">
        <a href="index.php?ruta=home" class="shrink-0" aria-label="iVento, inicio"><img src="public/img/ivento-horizontal.png" alt="iVento" class="h-12 w-32 object-contain sm:w-36 <?= $mostrarCiudad ? 'max-[360px]:w-24' : '' ?>"></a>
        <nav class="hidden items-center gap-1 lg:flex" aria-label="Navegación principal">
            <?php foreach ($principales as $destinoNav => $nombreNav): ?>
                <a class="iv-nav-link" href="index.php?ruta=<?= $destinoNav ?>"><?= $nombreNav ?></a>
            <?php endforeach; ?>
        </nav>
        <div class="flex min-w-0 items-center gap-2 max-[400px]:gap-1">
            <?php if ($sesionIniciada): ?>
                <?php if ($puedeCrear && $rutaActual !== 'crear-evento'): ?>
                    <a class="iv-nav-link max-sm:hidden" href="index.php?ruta=crear-evento"><?= iconoSvg('mas') ?> Crear</a>
                <?php endif; ?>
                <?php if ($rutaActual !== 'notificaciones'): ?>
                    <?php require __DIR__.'/campana.php'; ?>
                    <a data-campana class="iv-nav-link relative shrink-0" href="index.php?ruta=notificaciones" aria-label="Notificaciones"><svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span id="contador-avisos" class="hidden rounded-full bg-violet-500 px-1.5 text-xs max-sm:absolute max-sm:top-0 max-sm:right-0"></span></a>
                <?php endif; ?>
                <?php if ($rutaActual !== 'menu'): ?>
                    <a class="iv-nav-link max-sm:hidden" href="index.php?ruta=menu">Mi espacio</a>
                <?php endif; ?>
            <?php else: ?>
                <?php if ($rutaActual !== 'login'): ?>
                    <a class="iv-nav-link text-sm max-sm:hidden" href="index.php?ruta=login<?= $eventoRetorno ?>">Ingresar</a>
                <?php endif; ?>
                <?php if ($rutaActual !== 'registro'): ?>
                    <a class="iv-nav-link border border-white/40 max-sm:hidden" href="index.php?ruta=registro<?= $eventoRetorno ?>">Crear cuenta</a>
                <?php endif; ?>
            <?php endif; ?>
            <?php if ($mostrarCiudad): ?>
                <span class="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/10 px-2 py-1.5 text-center text-xs leading-tight text-balance text-white">
                    <?= iconoSvg('pin') ?> <?= htmlspecialchars($ciudadPerfil, ENT_QUOTES, 'UTF-8') ?>
                </span>
            <?php endif; ?>
            <details class="relative shrink-0 lg:hidden">
                <summary class="iv-nav-link cursor-pointer list-none px-2" aria-label="Abrir menú"><svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></summary>
                <nav aria-label="Más opciones" class="absolute right-0 top-full z-[1200] mt-2 flex w-56 flex-col rounded-2xl border border-white/15 bg-[#101a42] dark:bg-iv-raised dark:border-iv-line p-2 text-white shadow-xl">
                    <?php foreach ($opciones as $destinoNav => $nombreNav): ?>
                        <a class="iv-nav-link justify-start" href="index.php?ruta=<?= $destinoNav ?><?= in_array($destinoNav,['login','registro'],true)?$eventoRetorno:'' ?>"><?= $nombreNav ?></a>
                    <?php endforeach; ?>
                </nav>
            </details>
        </div>
    </div>
</header>
