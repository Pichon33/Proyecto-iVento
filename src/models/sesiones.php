<?php
// El registro usa una referencia aleatoria independiente de la cookie de PHP.
function seguridadConsulta(string $sql, array $datos = []): PDOStatement
{
    global $pdo;
    $q = $pdo->prepare($sql);
    $q->execute($datos);
    return $q;
}

const ACTIVIDADES_CUENTA = [
    'login' => ['Inicio de sesión', 'check', 'verde'],
    'salida' => ['Sesión cerrada', 'volver', 'gris'],
    'fallo' => ['Intento de ingreso fallido', 'escudo', 'naranja'],
    'codigo_fallido' => ['Código de acceso rechazado', 'escudo', 'naranja'],
    'verificar' => ['Correo verificado', 'correo', 'azul'],
    'correo' => ['Correo de la cuenta modificado', 'correo', 'naranja'],
    'activar' => ['Verificación en dos pasos activada', 'escudo', 'verde'],
    'desactivar' => ['Verificación en dos pasos desactivada', 'escudo', 'rojo'],
    'recuperacion' => ['Códigos de recuperación renovados', 'escudo', 'violeta'],
    'codigo_usado' => ['Código de recuperación utilizado', 'escudo', 'naranja'],
    'clave' => ['Contraseña modificada', 'llave', 'violeta'],
    'restablecer' => ['Contraseña restablecida', 'llave', 'violeta'],
    'cerrar' => ['Cierre de otra sesión', 'monitor', 'azul'],
    'cerrar_todas' => ['Cierre de las demás sesiones', 'monitor', 'azul'],
    'desbloquear' => ['Usuario desbloqueado', 'persona', 'gris'],
];

function nombreDispositivo(): string
{
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
    $sistema = match (true) {
        str_contains($ua, 'Android') => 'Android',
        str_contains($ua, 'iPhone') => 'iPhone',
        str_contains($ua, 'iPad') || (str_contains($ua, 'Macintosh') && str_contains($ua, 'Mobile/'))
            => 'iPad',
        str_contains($ua, 'Windows') => 'Windows',
        str_contains($ua, 'Macintosh') => 'macOS',
        str_contains($ua, 'CrOS') => 'ChromeOS',
        str_contains($ua, 'Linux') => 'Linux',
        default => 'Dispositivo',
    };
    $navegador = match (true) {
        str_contains($ua, 'Brave/') => 'Brave',
        preg_match('~Edg(A|iOS)?/~', $ua) === 1 => 'Edge',
        str_contains($ua, 'OPR/') => 'Opera',
        preg_match('~(Firefox|FxiOS)/~', $ua) === 1 => 'Firefox',
        str_contains($ua, 'SamsungBrowser/') => 'Samsung Internet',
        preg_match('~(Chrome|CriOS)/~', $ua) === 1 => 'Chromium',
        str_contains($ua, 'Safari/') => 'Safari',
        default => 'Navegador',
    };
    return $sistema . ' · ' . $navegador;
}

function actividadCuenta(int $id, string $tipo): void
{
    $ahora = time();
    $dispositivo = nombreDispositivo();
    seguridadConsulta('INSERT INTO ActividadCuenta(id_usuario,tipo,dispositivo,fecha) VALUES(?,?,?,?)', [
        $id,
        $tipo,
        $dispositivo,
        $ahora,
    ]);
    if (in_array($tipo, ['salida', 'desbloquear', 'login'], true)) {
        return;
    }
    // Solo dentro de iVento, sin encolar correos. Agrupar avisos de intentos fallidos.
    $clave = in_array($tipo, ['fallo', 'codigo_fallido'], true)
        ? 'acceso-' . $id . '-' . intdiv($ahora, 900)
        : null;
    $texto = ACTIVIDADES_CUENTA[$tipo][0] . ' · ' . $dispositivo;
    seguridadConsulta(
        "INSERT IGNORE INTO Notificacion(id_usuario,tipo,clase,texto,clave)
        SELECT ?,'seguridad','seguridad',?,? WHERE NOT EXISTS
        (SELECT 1 FROM PerfilExtra WHERE id_usuario=? AND FIND_IN_SET('seguridad',silenciados))",
        [$id, $texto, $clave, $id],
    );
}

function vinculoCuenta(): string
{
    return hash('sha256', $_SESSION['dispositivo'] ?? '');
}

function registrarDispositivo(int $id, int $version, string $credencial): void
{
    seguridadConsulta('DELETE FROM SesionCuenta WHERE id_usuario=? AND ultima<?', [$id, vigenciaSesion()]);
    $secreto = bin2hex(random_bytes(32));
    seguridadConsulta(
        'INSERT INTO SesionCuenta(id_usuario,vinculo,version,credencial,dispositivo,inicio,ultima)
        VALUES (?,?,?,?,?,?,?)',
        [$id, hash('sha256', $secreto), $version, $credencial, nombreDispositivo(), time(), time()],
    );
    $_SESSION['dispositivo'] = $secreto;
}

function retirarDispositivo(): void
{
    if (isset($_SESSION['dispositivo'], $_SESSION['user_id'])) {
        seguridadConsulta('DELETE FROM SesionCuenta WHERE id_usuario=? AND vinculo=?', [
            (int) $_SESSION['user_id'],
            vinculoCuenta(),
        ]);
    }
    unset($_SESSION['dispositivo']);
}

function vigenciaSesion(): int
{
    return time() - (int) ini_get('session.gc_maxlifetime');
}

function validarDispositivo(int $id, array $usuario): bool
{
    $version = (int) $usuario['version'];
    $credencial = hash('sha256', $usuario['password']);
    $coincide =
        (int) ($_SESSION['auth_version'] ?? 0) === $version &&
        (!isset($_SESSION['auth_credencial']) || hash_equals($_SESSION['auth_credencial'], $credencial));
    if (!isset($_SESSION['dispositivo'])) {
        // Migrar una sesión anterior al registro solo si sigue siendo válida.
        if (!$coincide) {
            return false;
        }
        registrarDispositivo($id, $version, $credencial);
    } else {
        $sesion = seguridadConsulta(
            'SELECT id,ultima FROM SesionCuenta
            WHERE id_usuario=? AND vinculo=? AND version=? AND credencial=? AND ultima>=?',
            [$id, vinculoCuenta(), $version, $credencial, vigenciaSesion()],
        )->fetch(PDO::FETCH_ASSOC);
        if (!$sesion) {
            return false;
        }
        if (!$coincide) {
            // El titular eligió conservar esta sesión al cambiar la contraseña.
            session_regenerate_id(true);
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            unset($_SESSION['auth_gestion'], $_SESSION['auth_login'], $_SESSION['seguridad_vinculo']);
        }
        if ((int) $sesion['ultima'] < time()) {
            seguridadConsulta('UPDATE SesionCuenta SET ultima=? WHERE id=?', [time(), $sesion['id']]);
        }
    }
    $_SESSION['auth_version'] = $version;
    $_SESSION['auth_credencial'] = $credencial;
    return true;
}

// Invocar dentro de la transacción de cuenta, con Usuario bloqueado.
function actualizarDispositivos(int $id, int $version, string $hash, bool $conservar): void
{
    $actual = vinculoCuenta();
    seguridadConsulta(
        'DELETE FROM SesionCuenta WHERE id_usuario=? AND (version<>? OR ultima<? OR (?=0 AND vinculo<>?))',
        [$id, $version - 1, vigenciaSesion(), (int) $conservar, $actual],
    );
    seguridadConsulta('UPDATE SesionCuenta SET version=?,credencial=? WHERE id_usuario=? AND version=?', [
        $version,
        hash('sha256', $hash),
        $id,
        $version - 1,
    ]);
}

function gestionarCuenta(int $id, string $accion, array $datos): string
{
    global $pdo;
    if ($accion === 'clave') {
        $actual = is_string($datos['actual'] ?? null) ? $datos['actual'] : '';
        $validada = seguridadContrasena($id, $actual);
        $nueva = is_string($datos['nueva'] ?? null) ? $datos['nueva'] : '';
        if ($nueva !== ($datos['repetir'] ?? null)) {
            throw new RuntimeException('Las contraseñas nuevas no coinciden.');
        }
        if ($nueva === $actual) {
            throw new RuntimeException('Elegí una contraseña distinta de la actual.');
        }
        if (mb_strlen($nueva) < 6 || !validarContrasena($nueva) || str_contains($nueva, "\0")) {
            throw new RuntimeException('Revisá los requisitos de la contraseña nueva.');
        }
        $nuevoHash = password_hash($nueva, PASSWORD_DEFAULT);
    }
    $pdo->beginTransaction();
    try {
        $u = seguridadCuenta($id, true);
        $version = (int) $u['version'];
        $vigente = seguridadConsulta(
            'SELECT id FROM SesionCuenta WHERE vinculo=? AND id_usuario=? AND version=? AND credencial=? FOR UPDATE',
            [vinculoCuenta(), $id, $version, hash('sha256', $u['password'])],
        )->fetchColumn();
        if (!$vigente || $version !== $_SESSION['auth_version']) {
            throw new RuntimeException('La sesión cambió. Recargá la página.');
        }
        if ($accion === 'cerrar') {
            $otro = filter_var($datos['destino'] ?? null, FILTER_VALIDATE_INT);
            $cambio = seguridadConsulta('DELETE FROM SesionCuenta WHERE id_usuario=? AND id=? AND id<>?', [
                $id,
                $otro,
                $vigente,
            ]);
            if (!$cambio->rowCount()) {
                throw new RuntimeException('No encontramos esa otra sesión activa.');
            }
            $mensaje = 'Cerraste la sesión seleccionada.';
        } elseif ($accion === 'desbloquear') {
            $otro = filter_var($datos['destino'] ?? null, FILTER_VALIDATE_INT);
            $cambio = seguridadConsulta(
                "DELETE FROM RelacionUsuario WHERE origen=? AND destino=? AND tipo='bloquear'",
                [$id, $otro],
            );
            if (!$cambio->rowCount()) {
                throw new RuntimeException('No encontramos ese bloqueo.');
            }
            $mensaje = 'Usuario desbloqueado.';
        } elseif ($accion === 'clave' || $accion === 'cerrar_todas') {
            $conservar = $accion === 'clave' && ($datos['mantener'] ?? '') === '1';
            if ($accion === 'clave') {
                if (!hash_equals($validada['password'], $u['password'])) {
                    throw new RuntimeException('La contraseña cambió. Volvé a intentarlo.');
                }
                seguridadConsulta('UPDATE Usuario SET password=? WHERE id_usuario=?', [$nuevoHash, $id]);
            }
            seguridadConsulta(
                'INSERT INTO SeguridadUsuario(id_usuario,version) VALUES(?,1) ON DUPLICATE KEY UPDATE version=version+1',
                [$id],
            );
            seguridadConsulta('UPDATE DesafioAcceso SET usado=1 WHERE id_usuario=?', [$id]);
            actualizarDispositivos($id, $version + 1, $nuevoHash ?? $u['password'], $conservar);
            $mensaje =
                ($accion === 'clave' ? 'Contraseña actualizada. ' : '') .
                ($conservar
                    ? 'Conservaste las otras sesiones activas.'
                    : 'Se cerraron las demás sesiones.');
        } else {
            throw new RuntimeException('Acción no disponible.');
        }
        actividadCuenta($id, $accion);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
    if ($accion === 'clave' || $accion === 'cerrar_todas') {
        session_regenerate_id(true);
        $_SESSION['auth_version'] = $version + 1;
        $_SESSION['auth_credencial'] = hash('sha256', $nuevoHash ?? $u['password']);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        unset($_SESSION['auth_gestion'], $_SESSION['auth_login'], $_SESSION['seguridad_vinculo']);
    }
    return $mensaje;
}
