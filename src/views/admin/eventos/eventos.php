<?php
session_start();
require_once dirname(__DIR__, 4) . '/includes/config.php';
exigirAdministracion();
$filtrosHtml = htmlspecialchars(filtrosAdmin('eventos'), ENT_QUOTES, 'UTF-8');


$busqueda = is_string($_GET['busqueda'] ?? null) ? mb_substr(trim($_GET['busqueda']),0,255) : '';
$textoBusqueda = '%' . $busqueda . '%';
$estadoFiltro = in_array($_GET['estado'] ?? '', ['Pendiente','Aprobado','Rechazado'], true) ? $_GET['estado'] : '';

$stmt = $pdo->prepare(
    "SELECT e.id_evento, e.titulo, e.fecha, e.hora, e.estado, e.latitud, e.longitud,
            c.nombre AS categoria, u.nombre_lugar AS ubicacion
     FROM Evento e
     INNER JOIN Categoria c ON e.id_categoria = c.id_categoria
     INNER JOIN Ubicacion u ON e.id_ubicacion = u.id_ubicacion
     WHERE e.titulo LIKE ? AND (? = '' OR e.estado = ?)
     ORDER BY e.fecha DESC, e.hora DESC"
);
$stmt->execute([$textoBusqueda, $estadoFiltro, $estadoFiltro]);
$eventos = $stmt->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <?= pestanaHtml('Eventos') ?>
    <link rel="stylesheet" href="public/css/admin.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,4).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,4).'/public/js/tema.js') ?>"></script>
</head>
<body class="admin-page">
<?php require dirname(__DIR__).'/navegacion.php'; ?>
<?php mostrarErrorFormulario($_SESSION['error_admin'] ?? ''); unset($_SESSION['error_admin']); ?>

<main class="listado-admin">
    <a class="volver-admin" href="index.php?ruta=admin"><?= iconoSvg('volver') ?> Volver al panel</a>

    <header class="encabezado-listado max-md:items-start max-md:flex-col">
        <div>
            <span class="etiqueta-admin">Administración</span>
            <h1>Eventos</h1>
            <p>Revisá las publicaciones, sus fechas y sus ubicaciones.</p>
        </div>

        <a class="boton-admin" href="index.php?ruta=admin/eventos/crear<?= $filtrosHtml ?>">Nuevo evento</a>
    </header>

    <form id="formularioBusquedaEventos" class="buscador-admin max-md:items-stretch max-md:flex-col max-md:gap-[7px]" method="GET" action="index.php">
        <input type="hidden" name="ruta" value="admin/eventos">
        <?php if ($estadoFiltro): ?><input type="hidden" name="estado" value="<?= $estadoFiltro ?>"><?php endif; ?>
        <label for="busquedaEventos">Buscar por nombre del evento</label>
        <input id="busquedaEventos" type="search" name="busqueda" value="<?= htmlspecialchars($busqueda) ?>" placeholder="Ej.: Feria" autocomplete="off">
    </form>

    <section class="panel-tabla-admin">
        <div class="panel-tabla-cabecera">
            <h2><?= $estadoFiltro ? 'Estado · '.$estadoFiltro : 'Todas las publicaciones' ?></h2>
            <?php if ($estadoFiltro): ?><a href="index.php?ruta=admin/eventos">Quitar filtro</a><?php endif; ?>
            <span><?= count($eventos) ?> en total</span>
        </div>

        <div class="tabla-scroll">
            <table class="tabla-listado">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Evento</th>
                        <th>Fecha y hora</th>
                        <th>Estado</th>
                        <th>Categoría</th>
                        <th>Ubicación</th>
                        <th>Coordenadas</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (!$eventos): ?>
                        <tr><td colspan="8">No hay registros para mostrar.</td></tr>
                    <?php endif; ?>
                    <?php foreach ($eventos as $evento): ?>
                        <tr>
                            <td data-label="ID"><?= $evento['id_evento'] ?></td>
                            <td data-label="Evento"><?= htmlspecialchars($evento['titulo']) ?></td>
                            <td data-label="Fecha y hora"><span><?= htmlspecialchars($evento['fecha']) ?><br><?= htmlspecialchars(substr($evento['hora'], 0, 5)) ?></span></td>
                            <td data-label="Estado"><span class="estado-listado"><?= htmlspecialchars($evento['estado']) ?></span></td>
                            <td data-label="Categoría"><?= htmlspecialchars($evento['categoria']) ?></td>
                            <td data-label="Ubicación"><?= htmlspecialchars($evento['ubicacion']) ?></td>
                            <td data-label="Coordenadas"><?= htmlspecialchars($evento['latitud']) ?>, <?= htmlspecialchars($evento['longitud']) ?></td>
                            <td data-label="Acciones">
                                <a class="accion-editar" href="index.php?ruta=admin/eventos/editar<?= $filtrosHtml ?>&amp;id=<?= $evento['id_evento'] ?>">Editar</a>
                                <form class="accion-formulario" action="index.php?ruta=admin/eventos/eliminar<?= $filtrosHtml ?>" method="POST" onsubmit="return confirm('¿Está seguro que desea eliminar este evento?')">
    <?= campoCsrf() ?>
                                    <input type="hidden" name="id" value="<?= $evento['id_evento'] ?>">
                                    <button class="accion-eliminar" type="submit">Eliminar</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    </section>
</main>


</body>
</html>
