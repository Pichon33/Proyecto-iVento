<?php
require_once dirname(__DIR__) . '/src/models/sesiones.php';
// Centros de las ciudades del perfil en Colonia [latitud, longitud] para Leaflet.
// Los eventos admiten también otras localidades.
const CIUDADES_PERFIL = [
    'Carmelo' => [-33.9968, -58.2836],
    'Colonia del Sacramento' => [-34.4699, -57.8434],
    'Colonia Valdense' => [-34.34002, -57.26281],
    'Florencio Sánchez' => [-33.87637, -57.37035],
    'Juan Lacaze' => [-34.435, -57.43541],
    'Nueva Helvecia' => [-34.285, -57.2337],
    'Nueva Palmira' => [-33.87109, -58.40689],
    'Ombúes de Lavalle' => [-33.94058, -57.80836],
    'Rosario' => [-34.31156, -57.35129],
    'Tarariras' => [-34.26483, -57.61434],
];

function ciudadPerfilActual(): ?string
{
    $ciudad = $_SESSION['ciudad'] ?? '';
    return !empty($_SESSION['user_id']) && isset(CIUDADES_PERFIL[$ciudad]) ? $ciudad : null;
}

// Ayudas comunes para los formularios PHP, sin agregar un framework.
function validarContrasena(string $contrasena): bool
{
    return strlen($contrasena) >= 6 &&
        strlen($contrasena) <= 72 &&
        preg_match('/[A-Z]/', $contrasena) &&
        preg_match('/[a-z]/', $contrasena) &&
        preg_match('/[0-9!@#$%^&*]/', $contrasena);
}
function csrfValido($token): bool
{
    return is_string($token) && isset($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}
function campoCsrf(): string
{
    return '<input type="hidden" name="csrf" value="' .
        htmlspecialchars($_SESSION['csrf'], ENT_QUOTES, 'UTF-8') .
        '">';
}
function actualizarSesionUsuario(): void
{
    global $pdo;
    if (session_status() !== PHP_SESSION_ACTIVE) {
        return;
    }
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
    if (empty($_SESSION['user_id'])) {
        return;
    }
    $q = $pdo->prepare('SELECT u.username,u.email,u.rol,u.password,p.ubicacion,COALESCE(s.version,0) AS version
        FROM Usuario u LEFT JOIN SeguridadUsuario s ON s.id_usuario=u.id_usuario
        LEFT JOIN PerfilUsuario p ON p.id_usuario=u.id_usuario WHERE u.id_usuario=?');
    $q->execute([(int) $_SESSION['user_id']]);
    $usuario = $q->fetch(PDO::FETCH_ASSOC);
    if (!$usuario || !validarDispositivo((int) $_SESSION['user_id'], $usuario)) {
        unset(
            $_SESSION['dispositivo'],
            $_SESSION['seguridad_vinculo'],
            $_SESSION['user_id'],
            $_SESSION['username'],
            $_SESSION['email'],
            $_SESSION['rol'],
            $_SESSION['ciudad'],
            $_SESSION['auth_version'],
            $_SESSION['auth_credencial'],
            $_SESSION['auth_login'],
            $_SESSION['auth_gestion'],
        );
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        return;
    }
    $_SESSION['username'] = $usuario['username'];
    $_SESSION['email'] = $usuario['email'];
    $_SESSION['rol'] = $usuario['rol'];
    $_SESSION['ciudad'] = $usuario['ubicacion'];
}
function tienePublicaciones(): bool
{
    global $pdo;
    $id = (int) ($_SESSION['user_id'] ?? 0);
    if (!$id) {
        return false;
    }
    if (in_array($_SESSION['rol'] ?? '', ['Organizador', 'Administrador'], true)) {
        return true;
    }
    $q = $pdo->prepare("SELECT EXISTS(SELECT 1 FROM Colaborador WHERE id_usuario=? AND estado='activo')
        OR EXISTS(SELECT 1 FROM Evento WHERE id_usuario=?)");
    $q->execute([$id, $id]);
    return (bool) $q->fetchColumn();
}

function exigirAdministracion(bool $municipal = false): void
{
    $roles = $municipal ? ['Administrador', 'AutoridadMunicipal'] : ['Administrador'];
    if (empty($_SESSION['user_id']) || !in_array($_SESSION['rol'] ?? '', $roles, true)) {
        http_response_code(403);
        exit('Acceso denegado.');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && !csrfValido($_POST['csrf'] ?? null)) {
        http_response_code(403);
        exit('La sesión cambió o el formulario no es válido. Volvé a cargar la página.');
    }
}
function datoFormulario(string $nombre): string
{
    return is_string($_POST[$nombre] ?? null) ? trim($_POST[$nombre]) : '';
}

// Tras editar o crear, restaurar únicamente los filtros que admite cada listado.
function filtrosAdmin(string $seccion): string
{
    $filtros = [];
    if (is_string($_GET['busqueda'] ?? null) && $_GET['busqueda'] !== '') {
        $filtros['busqueda'] = mb_substr($_GET['busqueda'], 0, 255);
    }
    if (
        $seccion === 'eventos' &&
        in_array($_GET['estado'] ?? null, ['Pendiente', 'Aprobado', 'Rechazado'], true)
    ) {
        $filtros['estado'] = $_GET['estado'];
    }
    if ($seccion === 'usuarios' && ($_GET['rol'] ?? '') === 'Organizador') {
        $filtros['rol'] = 'Organizador';
    }
    return $filtros ? '&' . http_build_query($filtros) : '';
}
function mostrarErrorFormulario(string $error): void
{
    if ($error !== '') {
        echo '<p class="error" role="alert">' . htmlspecialchars($error, ENT_QUOTES, 'UTF-8') . '</p>';
    }
}

function pestanaHtml(string $seccion): string
{
    $titulo = htmlspecialchars($seccion, ENT_QUOTES, 'UTF-8');
    $version = filemtime(__DIR__ . '/../public/img/favicon.ico');
    return '<title>' .
        $titulo .
        ' | iVento</title>' .
        PHP_EOL .
        '    <link rel="icon" href="public/img/favicon.ico?v=' .
        $version .
        '">';
}

// Iconos SVG locales: mismo trazo en PHP y JavaScript, sin fuentes externas.
function iconoSvg(string $nombre, string $clase = 'iv-svg'): string
{
    $nombre = preg_replace('/[^a-z-]/', '', $nombre);
    $clase = htmlspecialchars($clase, ENT_QUOTES, 'UTF-8');
    return '<svg class="' .
        $clase .
        '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="public/img/iconos.svg?v=6#' .
        $nombre .
        '"></use></svg>';
}
