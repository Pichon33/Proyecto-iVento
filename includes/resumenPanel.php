<main id="contenido" tabindex="-1" class="iv-dashboard">
    <header class="iv-admin-intro">
        <div>
            <h1>Hola, <?= $nombrePanel ?></h1>
            <span><?= $subtituloPanel ?></span>
        </div>
        <a class="<?= $inicioPanel === 'admin' ? 'boton-admin' : 'iv-btn' ?>" href="index.php?ruta=<?= $accionPanel[0] ?>"><?= iconoSvg($accionPanel[1]) ?> <?= $accionPanel[2] ?></a>
    </header>
    <div class="grid gap-4 md:grid-cols-2">
        <?php foreach ($resumenes as [$titulo, $icono, $filas]): ?>
            <section class="iv-admin-summary">
                <h2><?= iconoSvg($icono) ?> <?= $titulo ?></h2>
                <?php foreach ($filas as $fila): [$etiqueta, $cantidad, $destino]=$fila; ?>
                    <a href="index.php?ruta=<?= $destino ?>">
                        <?= $etiqueta ?><?php if ($destino==='entradas' && !empty($fila[3])): ?><span class="iv-ticket-status" data-tipo="hoy"><?= (int)$fila[3] ?> hoy</span><?php endif; ?><strong<?= $destino==='notificaciones'?' data-total-avisos':'' ?>><?= (int) $cantidad ?></strong><?= iconoSvg('flecha', 'size-4') ?>
                    </a>
                <?php endforeach; ?>
            </section>
        <?php endforeach; ?>
    </div>
    <h2 class="iv-admin-shortcuts">Accesos rápidos</h2>
    <div class="grid gap-4 <?= count($accesos) === 4 ? 'md:grid-cols-2' : 'md:grid-cols-3' ?>">
        <?php foreach ($accesos as [$seccion, $icono, $titulo, $descripcion]): ?>
            <a class="iv-admin-link" href="index.php?ruta=<?= $seccion ?>">
                <span><?= iconoSvg($icono) ?> <?= $titulo ?> <?= iconoSvg('flecha', 'ml-auto size-4') ?></span>
                <p><?= $descripcion ?></p>
                <?php if ($seccion === 'admin/cortes' && !CORTES_PUBLICOS): ?>
                    <small>Solo administración</small>
                <?php endif; ?>
            </a>
        <?php endforeach; ?>
    </div>
</main>
