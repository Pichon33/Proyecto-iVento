<?php
if (!isset($inicioPanel, $gruposPanel, $_SESSION['user_id'])) { return; }
$rutaPanel = $route ?? '';
$esFormulario = str_ends_with($rutaPanel, '/editar') || str_ends_with($rutaPanel, '/crear');
$nombrePanel = htmlspecialchars($_SESSION['username'], ENT_QUOTES, 'UTF-8');
$consultaAvisos = $pdo->prepare('SELECT COUNT(*) FROM Notificacion WHERE id_usuario = ? AND leida = 0 AND archivada = 0 AND eliminada IS NULL');
$consultaAvisos->execute([$_SESSION['user_id']]);
$avisosPanel = (int) $consultaAvisos->fetchColumn();
?>
<script defer src="public/js/volver.js?v=<?= filemtime(dirname(__DIR__).'/public/js/volver.js') ?>"></script>
<header class="iv-admin-bar">
    <button type="button" class="iv-admin-icon lg:hidden" aria-label="Abrir menú" aria-controls="menu-admin" aria-haspopup="dialog" id="abrir-menu-admin">
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
    </button>
    <a class="iv-logo-tematico" href="index.php?ruta=home" aria-label="Inicio de iVento">
        <img src="public/img/ivento-horizontal.png" alt="iVento">
    </a>
    <nav aria-label="<?= $tituloPanel ?>" class="iv-admin-nav">
        <?php if ($esFormulario): ?>
            <a href="index.php?ruta=admin">Panel</a>
        <?php elseif ($inicioPanel === 'admin'): ?>
            <a href="index.php?ruta=menu" data-historial><?= iconoSvg('brujula') ?> Mi espacio</a>
        <?php endif; ?>
        <?php foreach ($gruposPanel as $tituloGrupo => $enlacesPanel):
            $enlacesPanel = array_filter($enlacesPanel, static function ($enlace) use ($rutaPanel) {
                if ($enlace[0] === $rutaPanel) { return false; }
                if ($rutaPanel === 'publicaciones' && $enlace[0] === 'crear-evento') { return false; }
                // El panel y el listado ya tienen un botón para crear eventos.
                return $enlace[0] !== 'admin/eventos/crear' || !in_array($rutaPanel, ['admin', 'admin/eventos'], true);
            });
            if (!$enlacesPanel) { continue; }
        ?>
            <details name="navegacion-admin">
                <summary><?= $tituloGrupo ?> <?= iconoSvg('flecha', 'size-3.5 rotate-90') ?></summary>
                <div class="iv-admin-pop">
                    <?php foreach ($enlacesPanel as [$destinoPanel, $iconoPanel, $textoPanel]): ?>
                        <a href="index.php?ruta=<?= $destinoPanel ?>">
                            <?= iconoSvg($iconoPanel) ?> <?= $textoPanel ?>
                        </a>
                    <?php endforeach; ?>
                </div>
            </details>
        <?php endforeach; ?>
    </nav>
    <?php if (!empty($ciudadPanel)): ?>
        <span class="iv-panel-city"><?= iconoSvg('pin') ?> <?= htmlspecialchars($ciudadPanel, ENT_QUOTES, 'UTF-8') ?></span>
    <?php endif; ?>
    <a data-campana class="iv-admin-icon <?= empty($ciudadPanel) ? 'ml-auto' : '' ?>" href="index.php?ruta=notificaciones" aria-label="Notificaciones, <?= $avisosPanel ?> sin leer">
        <?= iconoSvg('aviso', 'size-[21px]') ?>
        <span id="contador-avisos" class="<?= $avisosPanel ? '' : 'hidden' ?>"><?= min(99, $avisosPanel) ?><?= $avisosPanel > 99 ? '+' : '' ?></span>
    </a>
    <?php require __DIR__.'/campana.php'; ?>
    <details name="navegacion-admin" class="iv-admin-account">
        <summary aria-label="Cuenta de <?= $nombrePanel ?>">
            <?= iconoSvg('persona', 'size-4 shrink-0') ?><span class="truncate"><?= $nombrePanel ?></span><?= iconoSvg('flecha', 'size-3.5 shrink-0 rotate-90') ?>
        </summary>
        <div class="iv-admin-pop">
            <?php if ($rutaPanel !== 'perfil'): ?>
                <a href="index.php?ruta=perfil"><?= iconoSvg('persona') ?> Mi perfil</a>
            <?php endif; ?>
            <?php if ($inicioPanel === 'menu' && $rutaPanel !== 'perfil'): ?>
                <a href="index.php?ruta=perfil/editar"><?= iconoSvg('lapiz') ?> Editar perfil</a>
            <?php elseif ($esFormulario || $rutaPanel === 'perfil'): ?>
                <a href="index.php?ruta=menu"><?= iconoSvg('brujula') ?> Mi espacio</a>
            <?php endif; ?>
            <a href="index.php?ruta=seguridad"><?= iconoSvg('escudo') ?> Seguridad</a>
        </div>
    </details>
    <dialog id="menu-admin" aria-label="Menú de <?= $tituloPanel ?>">
        <div class="mb-4 flex items-center justify-between pl-3">
            <strong><?= $tituloPanel ?></strong>
            <button type="button" class="iv-admin-icon" aria-label="Cerrar menú"><?= iconoSvg('cerrar', 'size-5') ?></button>
        </div>
    </dialog>
</header>
<script defer src="public/js/admin/navegacion.js?v=<?= filemtime(dirname(__DIR__).'/public/js/admin/navegacion.js') ?>"></script>
