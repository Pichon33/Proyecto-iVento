<?php
// Mantener una sola URL base para que imágenes, formularios y enlaces sean relativos al proyecto.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    $consulta = $_SERVER['QUERY_STRING'] ?? '';
    header('Location: ../index.php' . ($consulta === '' ? '' : '?' . $consulta), true, 307);
    exit();
}

// Aplicar antes de que las vistas abran la sesión. En HTTPS la cookie solo viaja cifrada.
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);

require_once dirname(__DIR__) . '/src/controllers/PageController.php';

$routes = require dirname(__DIR__) . '/src/routes/routes.php';
$route = isset($_GET['ruta']) && is_string($_GET['ruta']) ? $_GET['ruta'] : 'home';

(new PageController($routes))->dispatch($route);
