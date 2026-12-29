<?php
session_start();
require_once dirname(__DIR__, 4) . '/includes/config.php';
exigirAdministracion();
$filtrosHtml = htmlspecialchars(filtrosAdmin('ubicaciones'), ENT_QUOTES, 'UTF-8');


$busqueda = is_string($_GET['busqueda'] ?? null) ? mb_substr(trim($_GET['busqueda']),0,255) : '';
$textoBusqueda = '%' . $busqueda . '%';

$stmt = $pdo->prepare(
    "SELECT * FROM Ubicacion
     WHERE nombre_lugar LIKE ?
     ORDER BY nombre_lugar"
);
$stmt->execute([$textoBusqueda]);
$ubicaciones = $stmt->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <?= pestanaHtml('Ubicaciones') ?>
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
            <h1>Ubicaciones</h1>
            <p>Gestioná los lugares y sus coordenadas para los eventos.</p>
        </div>

        <a class="boton-admin" href="index.php?ruta=admin/ubicaciones/crear<?= $filtrosHtml ?>">Nueva ubicación</a>
    </header>

    <form id="formularioBusquedaUbicaciones" class="buscador-admin max-md:items-stretch max-md:flex-col max-md:gap-[7px]" method="GET" action="index.php">
        <input type="hidden" name="ruta" value="admin/ubicaciones">
        <label for="busquedaUbicaciones">Buscar por nombre del lugar</label>
        <input id="busquedaUbicaciones" type="search" name="busqueda" value="<?= htmlspecialchars($busqueda) ?>" placeholder="Ej.: Plaza" autocomplete="off">
    </form>

    <section class="panel-tabla-admin">
        <div class="panel-tabla-cabecera">
            <h2>Ubicaciones guardadas</h2>
            <span><?= count($ubicaciones) ?> en total</span>
        </div>

        <div class="tabla-scroll">
            <table class="tabla-listado">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Lugar</th>
                        <th>Dirección</th>
                        <th>Latitud</th>
                        <th>Longitud</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (!$ubicaciones): ?>
                        <tr><td colspan="6">No hay registros para mostrar.</td></tr>
                    <?php endif; ?>
                    <?php foreach ($ubicaciones as $ubicacion): ?>
                        <tr>
                            <td data-label="ID"><?= $ubicacion['id_ubicacion'] ?></td>
                            <td data-label="Lugar"><?= htmlspecialchars($ubicacion['nombre_lugar']) ?></td>
                            <td data-label="Dirección"><?= htmlspecialchars($ubicacion['direccion']) ?></td>
                            <td data-label="Latitud"><?= htmlspecialchars($ubicacion['latitud']) ?></td>
                            <td data-label="Longitud"><?= htmlspecialchars($ubicacion['longitud']) ?></td>
                            <td data-label="Acciones">
                                <a class="accion-editar" href="index.php?ruta=admin/ubicaciones/editar<?= $filtrosHtml ?>&amp;id=<?= $ubicacion['id_ubicacion'] ?>">Editar</a>
                                <form class="accion-formulario" action="index.php?ruta=admin/ubicaciones/eliminar<?= $filtrosHtml ?>" method="POST" onsubmit="return confirm('¿Está seguro que desea eliminar esta ubicación?')">
    <?= campoCsrf() ?>
                                    <input type="hidden" name="id" value="<?= $ubicacion['id_ubicacion'] ?>">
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
