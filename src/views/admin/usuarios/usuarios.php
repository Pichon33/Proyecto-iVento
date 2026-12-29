<?php
session_start();
require_once dirname(__DIR__, 4) . '/includes/config.php';
exigirAdministracion();
$filtrosHtml = htmlspecialchars(filtrosAdmin('usuarios'), ENT_QUOTES, 'UTF-8');


$busqueda = is_string($_GET['busqueda'] ?? null) ? mb_substr(trim($_GET['busqueda']),0,255) : '';
$textoBusqueda = '%' . $busqueda . '%';
$soloOrganizadores = ($_GET['rol'] ?? '') === 'Organizador';

$stmt = $pdo->prepare(
    "SELECT * FROM Usuario
     WHERE username LIKE ? AND (? = 0 OR rol = 'Organizador')
     ORDER BY id_usuario DESC"
);
$stmt->bindValue(1, $textoBusqueda);
$stmt->bindValue(2, (int) $soloOrganizadores, PDO::PARAM_INT);
$stmt->execute();
$usuarios = $stmt->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <?= pestanaHtml('Usuarios') ?>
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
            <h1>Usuarios</h1>
            <p>Gestioná las cuentas y los permisos de acceso a iVento.</p>
        </div>

        <a class="boton-admin" href="index.php?ruta=admin/usuarios/crear<?= $filtrosHtml ?>">Nuevo usuario</a>
    </header>

    <form id="formularioBusquedaUsuarios" class="buscador-admin max-md:items-stretch max-md:flex-col max-md:gap-[7px]" method="GET" action="index.php">
        <input type="hidden" name="ruta" value="admin/usuarios">
        <?php if ($soloOrganizadores): ?><input type="hidden" name="rol" value="Organizador"><?php endif; ?>
        <label for="busquedaUsuarios">Buscar por nombre de usuario</label>
        <input id="busquedaUsuarios" type="search" name="busqueda" value="<?= htmlspecialchars($busqueda) ?>" placeholder="Ej.: Santi" autocomplete="off">
    </form>

    <section class="panel-tabla-admin">
        <div class="panel-tabla-cabecera">
            <h2><?= $soloOrganizadores ? 'Organizadores' : 'Usuarios registrados' ?></h2>
            <?php if ($soloOrganizadores): ?><a href="index.php?ruta=admin/usuarios">Quitar filtro</a><?php endif; ?>
            <span><?= count($usuarios) ?> en total</span>
        </div>

        <div class="tabla-scroll">
            <table class="tabla-listado">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Usuario</th>
                        <th>Correo electrónico</th>
                        <th>Rol</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (!$usuarios): ?>
                        <tr><td colspan="5">No hay registros para mostrar.</td></tr>
                    <?php endif; ?>
                    <?php foreach ($usuarios as $usuario): ?>
                        <tr>
                            <td data-label="ID"><?= $usuario['id_usuario'] ?></td>
                            <td data-label="Usuario"><?= htmlspecialchars($usuario['username']) ?></td>
                            <td data-label="Correo electrónico"><?= htmlspecialchars($usuario['email']) ?></td>
                            <td data-label="Rol"><span class="rol-listado"><?= htmlspecialchars($usuario['rol']) ?></span></td>
                            <td data-label="Acciones">
                                <a class="accion-editar" href="index.php?ruta=admin/usuarios/editar<?= $filtrosHtml ?>&amp;id=<?= $usuario['id_usuario'] ?>">Editar</a>
                                <form class="accion-formulario" action="index.php?ruta=admin/usuarios/eliminar<?= $filtrosHtml ?>" method="POST" onsubmit="return confirm('¿Está seguro que desea eliminar este usuario?')">
    <?= campoCsrf() ?>
                                    <input type="hidden" name="id" value="<?= $usuario['id_usuario'] ?>">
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
