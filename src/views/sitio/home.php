<?php
require_once dirname(__DIR__,3).'/src/models/inicio.php';
$ciudadInicio = ciudadInicio($_GET);
$portada = portadaInicio($ciudadInicio);
$seleccionLocal = $ciudadInicio ? ['grupo'=>'cerca','ciudad'=>$ciudadInicio] : [];
$enlaceEventos = static fn(array $opciones=[])=>h('index.php?'.http_build_query(['ruta'=>'eventos']+$opciones));
$atajos = [
    ['calendario','Hoy',['fecha'=>'hoy']],
    ['reloj','Mañana',['fecha'=>'manana']],
    ['estrella','Este finde',['fecha'=>'finde']],
    ['entrada','Gratis',['precio'=>'gratis']],
    ['ubicacion','Cerca de mí',['orden'=>'cerca','ciudad'=>$ciudadInicio ?? '']]
];
$bruno = $portada['bruno'];
$sinLocales = $ciudadInicio && !$portada['locales'];
$hayArchivo = $portada['archivo'] && $portada['destacados'];
$datosInicio = [
    'usuario'=>usuarioActual() ? ['id'=>usuarioActual()] : null, 'csrf'=>$_SESSION['csrf'],
    'hoy'=>date('Y-m-d'), 'destacados'=>$portada['destacados'], 'cerca'=>$portada['cerca']
];

$urlBase = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
$urlCanonica = $urlBase . '/index.php?ruta=home';
?>
<!DOCTYPE html>
<html lang="es" class="motion-reduce:scroll-auto">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <?= pestanaHtml('Home') ?>
    <meta name="description" content="iVento centraliza la difusión de eventos, ferias y actividades recreativas en todo el departamento de Colonia. Descubrí qué hacer, dónde y cuándo.">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="<?php echo htmlspecialchars($urlCanonica); ?>">
    <meta property="og:type" content="website">
    <meta property="og:title" content="iVento | Encontrá tu próximo plan">
    <meta property="og:description" content="Eventos, ferias y actividades recreativas de todo el departamento de Colonia, todo en un mismo lugar.">
    <meta property="og:image" content="<?php echo htmlspecialchars($urlBase . '/public/img/ivento-horizontal.png'); ?>">
    <meta property="og:url" content="<?php echo htmlspecialchars($urlCanonica); ?>">
    <meta property="og:locale" content="es_UY">
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
</head>
<body class="iv-app <?= usuarioActual()?'iv-con-navegacion':'' ?>" data-pagina="home">
<a class="enlace-saltar" href="#contenido">Ir al contenido</a>
<?php require dirname(__DIR__,3).'/includes/navegacion.php'; ?>
<main id="contenido" tabindex="-1" class="iv-home mx-auto w-full max-w-7xl p-4 sm:p-6">
    <div class="iv-home-hero">
        <section aria-labelledby="inicio-titulo">
            <form action="index.php" class="iv-home-location" method="get">
                <input type="hidden" name="ruta" value="home">
                <label>
                    <?= iconoSvg('pin','size-4') ?>
                    <span><?= $ciudadInicio ? 'Cambiar ciudad' : 'Colonia, Uruguay' ?></span>
                    <?= iconoSvg('flecha','size-3 rotate-90') ?>
                    <select name="ciudad" id="ciudad-inicio" aria-label="Explorar otra ciudad sin cambiar mi perfil">
                        <option value="">Todo Colonia</option>
                        <?php foreach (array_keys(CIUDADES_PERFIL) as $nombreCiudad): ?>
                            <option <?= $nombreCiudad===$ciudadInicio?'selected':'' ?>><?= h($nombreCiudad) ?></option>
                        <?php endforeach; ?>
                    </select>
                </label>
                <noscript><button class="iv-btn-light">Aplicar</button></noscript>
            </form>
            <h1 id="inicio-titulo">Descubrí qué hacer <span>en <?= h($ciudadInicio ?? 'Colonia') ?></span></h1>
            <form role="search" action="index.php" method="get" class="iv-home-search">
                <input type="hidden" name="ruta" value="eventos">
                <?php foreach ($seleccionLocal as $campo=>$valor): ?>
                    <input type="hidden" name="<?= $campo ?>" value="<?= h($valor) ?>">
                <?php endforeach; ?>
                <?= iconoSvg('buscar','size-5') ?>
                <input type="search" name="texto" aria-label="Buscar eventos, lugares o categorías" maxlength="150" placeholder="Buscar eventos…" enterkeyhint="search">
                <button class="iv-btn" aria-label="Buscar"><?= iconoSvg('flecha','size-5') ?></button>
            </form>
            <div class="iv-home-links">
                <a class="iv-btn" href="<?= $enlaceEventos($seleccionLocal) ?>"><?= iconoSvg('calendario','size-4') ?>Explorar eventos</a>
                <a class="iv-btn-light" href="index.php?ruta=mapa<?= $ciudadInicio?'&amp;ciudad='.rawurlencode($ciudadInicio):'' ?>"><?= iconoSvg('mapa','size-4') ?>Ver mapa</a>
            </div>
            <nav class="iv-home-quick" aria-label="Filtros rápidos de eventos">
                <?php foreach ($atajos as [$icono,$texto,$filtro]): ?>
                    <a href="<?= $enlaceEventos($filtro+['periodo'=>'proximos']+($icono==='ubicacion'?[]:$seleccionLocal)) ?>"><?= iconoSvg($icono,'size-4') ?><?= $texto ?></a>
                <?php endforeach; ?>
            </nav>
        </section>
        <?php if ($portada['destacados']): ?>
        <section id="destacados" class="iv-feature" aria-label="<?= $hayArchivo?'Destacados anteriores':'Eventos destacados' ?>" aria-roledescription="carrusel">
            <?php $primero=$portada['destacados'][0]; ?>
            <a href="index.php?ruta=evento&amp;id=<?= $primero['id_evento'] ?>" class="iv-feature-slide">
                <div class="iv-feature-copy">
                    <span class="iv-feature-label"><?= $hayArchivo?'Destacados anteriores · Finalizado':'Destacados' ?></span>
                    <h2><?= h($primero['titulo']) ?></h2>
                    <p><?= h($primero['fecha']) ?> · <?= h(ciudadEventoInicio($primero)) ?></p>
                    <span class="iv-feature-cta">Ver evento</span>
                </div>
            </a>
        </section>
        <?php else: ?>
        <aside class="iv-home-welcome">
            <img src="public/img/bruno.webp" width="320" height="320" alt="Bruno, la mascota de iVento">
            <div><h2>Un buen plan empieza por descubrir.</h2><p class="iv-muted">Todavía no hay eventos publicados. Explorá las categorías con Bruno.</p>
                <a class="iv-sec-link" href="#categorias">Ver categorías <?= iconoSvg('flecha','size-4') ?></a>
            </div>
        </aside>
        <?php endif; ?>
    </div>
    <?php if ($sinLocales && !$portada['archivo']): ?>
    <p class="iv-home-note"><?= iconoSvg('pin','size-5 shrink-0') ?>Todavía no hay eventos próximos en <?= h($ciudadInicio) ?>. Te mostramos otros planes del departamento.</p>
    <?php endif; ?>

    <section id="categorias" class="iv-home-section" aria-labelledby="titulo-categorias">
        <header>
            <h2 id="titulo-categorias">Explorá por categoría</h2>
            <?php if (count($portada['categorias'])>6): ?>
            <button class="iv-sec-link" type="button" id="mas-categorias" aria-controls="lista-categorias" aria-expanded="false" hidden>
                <span>Ver todas</span><?= iconoSvg('flecha','size-4 rotate-90') ?>
            </button>
            <?php endif; ?>
        </header>
        <div class="iv-home-categories" id="lista-categorias">
            <?php foreach ($portada['categorias'] as $categoria): ?>
            <a href="<?= $enlaceEventos(['categoria'=>$categoria]+$seleccionLocal) ?>">
                <span><?= iconoSvg('brujula','size-6') ?></span><strong><?= h($categoria) ?></strong>
            </a>
            <?php endforeach; ?>
            <?php if (!$portada['categorias']): ?><p class="iv-muted col-span-full">Las categorías estarán disponibles pronto.</p><?php endif; ?>
        </div>
    </section>

    <?php if ($portada['cerca']): ?>
    <section class="iv-home-section" aria-labelledby="titulo-cerca">
        <header>
            <h2 id="titulo-cerca"><?= $portada['cercaLocal']?'Cerca de vos':'Próximos en Colonia' ?></h2>
            <a href="<?= $enlaceEventos(['periodo'=>'proximos']+($portada['cercaLocal']?$seleccionLocal:[])) ?>" class="iv-sec-link">Ver todos <?= iconoSvg('flecha','size-4') ?></a>
        </header>
        <div class="iv-home-near">
            <?php foreach ($portada['cerca'] as $evento): ?>
                <a class="iv-panel" href="index.php?ruta=evento&amp;id=<?= $evento['id_evento'] ?>"><?= h($evento['titulo']) ?></a>
            <?php endforeach; ?>
        </div>
    </section>
    <?php endif; ?>

    <div class="iv-home-pair iv-home-section">
        <?php if ($portada['destacados']): ?>
        <aside class="iv-home-bruno" aria-labelledby="titulo-bruno">
            <div>
                <span class="iv-kicker"><?= iconoSvg('estrella','size-4') ?>Bruno te recomienda</span>
                <?php if ($bruno): ?>
                    <h2 id="titulo-bruno"><?= h($bruno['titulo']) ?></h2>
                    <p><?= $portada['afin']?'Por tu interés en ':'Para descubrir ' ?><?= h($bruno['categoria']) ?></p>
                    <p class="flex flex-wrap items-center gap-1.5"><?= iconoSvg('calendario','size-4') ?><?= date('d/m',strtotime($bruno['fecha'])) ?> · <?= h(substr($bruno['hora'],0,5)) ?><?= ciudadEventoInicio($bruno)?' · '.h(ciudadEventoInicio($bruno)):'' ?></p>
                    <a class="iv-sec-link" href="index.php?ruta=evento&amp;id=<?= $bruno['id_evento'] ?>">Ver evento <?= iconoSvg('flecha','size-4') ?></a>
                <?php else: ?>
                    <h2 id="titulo-bruno">Descubrí lo que pasó en Colonia</h2>
                    <p>Todavía no hay eventos próximos<?= $ciudadInicio?' en '.h($ciudadInicio):'' ?>. Mientras tanto, podés ver fotos y valoraciones de eventos anteriores.</p>
                    <a class="iv-sec-link" href="<?= $enlaceEventos(['periodo'=>'pasados']) ?>">Ver eventos anteriores <?= iconoSvg('flecha','size-4') ?></a>
                <?php endif; ?>
            </div>
            <img src="public/img/bruno.webp" width="320" height="320" alt="Bruno con su lupa" loading="lazy">
        </aside>
        <?php endif; ?>
        <section class="iv-panel iv-home-account" aria-labelledby="titulo-cuenta">
            <?php if ($sesionIniciada): ?>
                <h2 id="titulo-cuenta"><?= iconoSvg('calendario') ?>Tus próximos planes</h2>
                <?php foreach ($portada['planes'] as $plan): ?>
                    <a class="iv-saved-link" href="index.php?ruta=evento&amp;id=<?= $plan['id_evento'] ?>">
                        <span><?= date('d/m',strtotime($plan['fecha'])) ?> · <?= h(substr($plan['hora'],0,5)) ?></span>
                        <strong class="min-w-0 truncate"><?= h($plan['titulo']) ?></strong><?= iconoSvg('flecha','size-4 shrink-0') ?>
                    </a>
                <?php endforeach; ?>
                <?php if (!$portada['planes']): ?><p class="iv-muted">Cuando marques «Voy» o tengas una entrada, tu próximo plan aparecerá acá.</p><?php endif; ?>
                <div class="iv-home-actions">
                    <a class="iv-btn-light" href="index.php?ruta=menu"><?= iconoSvg('persona','size-4') ?>Mi espacio</a>
                    <?php if ($puedeCrear): ?>
                        <a class="iv-btn" href="index.php?ruta=crear-evento"><?= iconoSvg('mas','size-4') ?>Crear publicación</a>
                    <?php else: ?>
                        <a class="iv-btn" href="index.php?ruta=favoritos"><?= iconoSvg('corazon','size-4') ?>Guardados</a>
                    <?php endif; ?>
                </div>
            <?php else: ?>
                <h2 id="titulo-cuenta"><?= iconoSvg('corazon') ?>Guardá tus planes favoritos</h2>
                <p class="iv-muted">Creá tu cuenta para guardar eventos, recibir recordatorios y encontrar tus entradas en un solo lugar.</p>
                <div class="iv-home-actions">
                    <a class="iv-btn" href="index.php?ruta=registro">Crear cuenta</a>
                    <a class="iv-btn-light" href="index.php?ruta=login">Ingresar</a>
                </div>
            <?php endif; ?>
        </section>
    </div>

    <section class="iv-home-section iv-home-info" aria-label="Información de iVento">
        <details id="caracteristicas">
            <summary><?= iconoSvg('brujula') ?>Cómo funciona iVento<?= iconoSvg('flecha') ?></summary>
            <p>Buscá por fecha, categoría o localidad. Abrí el evento para consultar horarios, precio y acceso. En el mapa podés ubicar el lugar y, con tu cuenta, guardarlo para después.</p>
        </details>
        <details id="nosotros">
            <summary><?= iconoSvg('comunidad') ?>Sobre iVento<?= iconoSvg('flecha') ?></summary>
            <p>iVento es un servicio de ApexDigital SA, una sociedad anónima uruguaya. Desde Juan Lacaze reunimos actividades del departamento de Colonia para que más personas puedan conocerlas y participar.</p>
        </details>
        <details id="apexdigital">
            <summary><?= iconoSvg('estrella') ?>Misión, visión y valores<?= iconoSvg('flecha') ?></summary>
            <p><strong>Misión.</strong> Conectar a quienes organizan actividades con las personas que quieren participar.</p>
            <p><strong>Visión.</strong> Ser un lugar de referencia para descubrir actividades en la región.</p>
            <p><strong>Valores.</strong> Respeto, transparencia y compromiso con la comunidad. Aprender y mejorar en cada paso.</p>
        </details>
        <details id="contacto">
            <summary><?= iconoSvg('correo') ?>Contacto<?= iconoSvg('flecha') ?></summary>
            <p>Escribinos a <a class="underline" href="mailto:apexdigitaleventos@gmail.com">apexdigitaleventos@gmail.com</a>.</p>
        </details>
    </section>
</main>
<?php $mostrarNavegacionInferior=$sesionIniciada; require dirname(__DIR__,3).'/includes/pie.php'; ?>
<div id="aviso" role="status" aria-live="polite" class="iv-toast hidden"></div>
<dialog id="dialogo" class="iv-dialog" aria-label="Guardar eventos">
    <form method="dialog"><button class="iv-icon ml-auto" aria-label="Cerrar diálogo"><?= iconoSvg('cerrar') ?></button></form>
    <div id="dialogo-contenido"></div>
</dialog>
<script type="application/json" id="datos-inicio"><?= json_encode($datosInicio,JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE) ?></script>
<?php foreach (['categorias','catalogo','inicio','experiencia'] as $script): ?>
    <script src="public/js/<?= $script ?>.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/'.$script.'.js') ?>"></script>
<?php endforeach; ?>
</body>
</html>
