<?php
session_start();
require_once dirname(__DIR__, 4) . '/includes/config.php';
exigirAdministracion();
$filtrosHtml = htmlspecialchars(filtrosAdmin('categorias'), ENT_QUOTES, 'UTF-8');


$busqueda = is_string($_GET['busqueda'] ?? null) ? mb_substr(trim($_GET['busqueda']),0,255) : '';
$textoBusqueda = '%' . $busqueda . '%';

$stmt = $pdo->prepare(
    "SELECT * FROM Categoria
     WHERE nombre LIKE ?
     ORDER BY nombre"
);
$stmt->execute([$textoBusqueda]);
$categorias = $stmt->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <?= pestanaHtml('Categorías') ?>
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
            <h1>Categorías</h1>
            <p>Ordená los tipos de actividades que se pueden publicar.</p>
        </div>

        <a class="boton-admin" href="index.php?ruta=admin/categorias/crear<?= $filtrosHtml ?>">Nueva categoría</a>
    </header>

    <form id="formularioBusquedaCategorias" class="buscador-admin max-md:items-stretch max-md:flex-col max-md:gap-[7px]" method="GET" action="index.php">
        <input type="hidden" name="ruta" value="admin/categorias">
        <label for="busquedaCategorias">Buscar por nombre de categoría</label>
        <input id="busquedaCategorias" type="search" name="busqueda" value="<?= htmlspecialchars($busqueda) ?>" placeholder="Ej.: Música" autocomplete="off">
    </form>

    <section class="panel-tabla-admin">
        <div class="panel-tabla-cabecera">
            <h2>Categorías disponibles</h2>
            <span><?= count($categorias) ?> en total</span>
        </div>

        <div class="tabla-scroll">
            <table class="tabla-listado">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Nombre</th>
                        <th>Tipo</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (!$categorias): ?>
                        <tr><td colspan="4">No hay registros para mostrar.</td></tr>
                    <?php endif; ?>
                    <?php foreach ($categorias as $categoria): ?>
                        <tr>
                            <td data-label="ID"><?= $categoria['id_categoria'] ?></td>
                            <td data-label="Nombre"><?= htmlspecialchars($categoria['nombre']) ?></td>
                            <td data-label="Tipo"><?= htmlspecialchars($categoria['tipo']) ?></td>
                            <td data-label="Acciones">
                                <a class="accion-editar" href="index.php?ruta=admin/categorias/editar<?= $filtrosHtml ?>&amp;id=<?= $categoria['id_categoria'] ?>">Editar</a>
                                <form class="accion-formulario" action="index.php?ruta=admin/categorias/eliminar<?= $filtrosHtml ?>" method="POST" onsubmit="return confirm('¿Está seguro que desea eliminar esta categoría?')">
    <?= campoCsrf() ?>
                                    <input type="hidden" name="id" value="<?= $categoria['id_categoria'] ?>">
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
