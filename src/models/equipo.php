<?php
const PERMISOS_EQUIPO = [
    'editar' => 'Editar la publicación',
    'acceso' => 'Ver asistentes, exportar la lista y validar entradas',
    'cupones' => 'Gestionar cupones',
    'estadisticas' => 'Consultar estadísticas y descargar informes',
    'fotos' => 'Moderar fotos del evento',
];
const ROLES_EQUIPO = [
    'Coorganizador' => ['editar', 'acceso', 'cupones', 'estadisticas', 'fotos'],
    'Control de acceso' => ['acceso'],
    'Promotor' => ['cupones'],
    'Analista' => ['estadisticas'],
];

function permisosEvento(array $e): array
{
    $uid = usuarioActual();
    if (!$uid) {
        return [];
    }
    // La sesión ya se actualizó en config.php. El listado trae los permisos en su JOIN.
    if ((int) $e['id_usuario'] === $uid || ($_SESSION['rol'] ?? '') === 'Administrador') {
        return [...array_keys(PERMISOS_EQUIPO), 'equipo'];
    }
    $permisos =
        $e['permisos_equipo'] ??
        consulta(
            "SELECT permisos FROM Colaborador WHERE id_usuario=? AND id_evento=? AND estado='activo'",
            [$uid, $e['id_evento']],
        )->fetchColumn();
    return array_values(array_intersect(array_keys(PERMISOS_EQUIPO), explode(',', (string) $permisos)));
}

function actividadEquipo(int $id, string $accion, string $detalle): void
{
    consulta('INSERT INTO ActividadEquipo(id_evento,actor,accion,detalle,fecha) VALUES(?,?,?,?,?)', [
        $id,
        usuarioActual(),
        $accion,
        mb_substr($detalle, 0, 250),
        date('Y-m-d H:i:s'),
    ]);
}

function miembrosEquipo(int $id): array
{
    $filas = consulta(
        "SELECT c.id_usuario,u.username,p.avatar,c.estado,c.rol,c.permisos,c.desde,c.invitado
        FROM Colaborador c JOIN Usuario u ON u.id_usuario=c.id_usuario LEFT JOIN PerfilUsuario p ON p.id_usuario=u.id_usuario
        WHERE c.id_evento=? ORDER BY FIELD(c.estado,'activo','pendiente','suspendido'),u.username",
        [$id],
    )->fetchAll(PDO::FETCH_ASSOC);
    foreach ($filas as &$fila) {
        $fila['permisos'] = explode(',', $fila['permisos']);
    }
    return $filas;
}

function panelEquipo(int $id): array
{
    $e = eventoGestionable($id, 'equipo');
    $miembros = miembrosEquipo($id);
    array_unshift($miembros, [
        'id_usuario' => $e['id_usuario'],
        'username' => $e['organizador'],
        'avatar' => $e['avatar'],
        'estado' => 'activo',
        'rol' => 'Organizador',
        'permisos' => array_keys(PERMISOS_EQUIPO),
        'desde' => null,
        'propietario' => true,
    ]);
    // Agrupar las lecturas de puerta por persona y día, sin datos de asistentes.
    $actividad = consulta(
        "SELECT u.username,a.accion,a.detalle,MAX(a.fecha) fecha,COUNT(*) cantidad
        FROM ActividadEquipo a LEFT JOIN Usuario u ON u.id_usuario=a.actor WHERE a.id_evento=?
        GROUP BY a.actor,u.username,a.accion,a.detalle,IF(a.accion='entrada',DATE(a.fecha),a.id)
        ORDER BY fecha DESC,MAX(a.id) DESC LIMIT 40",
        [$id],
    )->fetchAll(PDO::FETCH_ASSOC);
    return [
        'evento' => fichaGestionEvento($e),
        'miembros' => $miembros,
        'actividad' => $actividad,
        'roles' => ROLES_EQUIPO,
        'opciones' => PERMISOS_EQUIPO,
    ];
}

function invitacionesEquipo(int $uid): array
{
    $filas = consulta(
        "SELECT c.id_evento,c.rol,c.permisos,c.clave,e.titulo,e.imagen,k.nombre categoria,u.username
        FROM Colaborador c JOIN Evento e ON e.id_evento=c.id_evento JOIN Categoria k ON k.id_categoria=e.id_categoria
        JOIN Usuario u ON u.id_usuario=c.invitador WHERE c.id_usuario=? AND c.estado='pendiente'
        AND NOT EXISTS(SELECT 1 FROM RelacionUsuario b WHERE b.tipo='bloquear' AND
        ((b.origen=c.id_usuario AND b.destino IN (c.invitador,e.id_usuario)) OR
         (b.destino=c.id_usuario AND b.origen IN (c.invitador,e.id_usuario)))) ORDER BY c.invitado DESC",
        [$uid],
    )->fetchAll(PDO::FETCH_ASSOC);
    foreach ($filas as &$f) {
        $f['permisos'] = array_values(
            array_intersect_key(PERMISOS_EQUIPO, array_flip(explode(',', $f['permisos']))),
        );
    }
    return $filas;
}

function condicionesEquipo(array $datos): array
{
    $rol = texto($datos['rol'] ?? '', 40);
    exigir(isset(ROLES_EQUIPO[$rol]), 'Elegí un rol válido.');
    $permisos = $datos['permisos'] ?? ROLES_EQUIPO[$rol];
    exigir(
        is_array($permisos) &&
            array_is_list($permisos) &&
            $permisos &&
            count($permisos) <= count(PERMISOS_EQUIPO),
        'Seleccioná al menos un permiso.',
    );
    foreach ($permisos as $p) {
        exigir(is_string($p) && isset(PERMISOS_EQUIPO[$p]), 'Permiso no válido.');
    }
    return [$rol, implode(',', array_intersect(array_keys(PERMISOS_EQUIPO), $permisos))];
}

function cerrarAvisoEquipo(array $fila): void
{
    consulta(
        "UPDATE Notificacion SET eliminada=NOW(),leida=1 WHERE id_usuario=? AND clave=? AND clase='colaboracion'",
        [$fila['id_usuario'], 'equipo-' . $fila['clave']],
    );
}

function responderEquipo(int $id, array $datos): void
{
    global $pdo;
    $uid = usuarioActual();
    $aceptar = $datos['aceptar'] ?? null;
    exigir(is_bool($aceptar), 'Elegí aceptar o rechazar.');
    $pdo->beginTransaction();
    $fila = consulta(
        "SELECT * FROM Colaborador WHERE id_evento=? AND id_usuario=? AND estado='pendiente' AND clave=? FOR UPDATE",
        [$id, $uid, texto($datos['clave'] ?? '', 33)],
    )->fetch(PDO::FETCH_ASSOC);
    exigir(
        $fila &&
            in_array($id, array_map('intval', array_column(invitacionesEquipo($uid), 'id_evento')), true),
        'Esta invitación ya no está disponible.',
        409,
    );
    cerrarAvisoEquipo($fila);
    if ($aceptar) {
        consulta(
            "UPDATE Colaborador SET estado='activo',desde=?,clave=NULL WHERE id_evento=? AND id_usuario=?",
            [date('Y-m-d H:i:s'), $id, $uid],
        );
    } else {
        consulta('DELETE FROM Colaborador WHERE id_evento=? AND id_usuario=?', [$id, $uid]);
    }
    actividadEquipo(
        $id,
        'respuesta',
        ($aceptar ? 'aceptó' : 'rechazó') . ' la invitación de ' . $fila['rol'],
    );
    $evento = consulta('SELECT id_usuario,titulo FROM Evento WHERE id_evento=?', [$id])->fetch(
        PDO::FETCH_ASSOC,
    );
    notificar(
        (int) $evento['id_usuario'],
        'social',
        $_SESSION['username'] .
            ($aceptar ? ' aceptó' : ' rechazó') .
            ' la invitación a ' .
            $evento['titulo'],
        $id,
        null,
        'colaboracion',
        $uid,
    );
    $pdo->commit();
}

function cambiarEquipo(int $id, string $accion, array $datos): void
{
    global $pdo;
    $e = eventoGestionable($id, 'equipo');
    $pdo->beginTransaction();
    if ($accion === 'colaborador') {
        [$rol, $permisos] = condicionesEquipo($datos);
        $correo = texto($datos['email'] ?? '', 256);
        exigir((bool) filter_var($correo, FILTER_VALIDATE_EMAIL), 'Revisá el correo.');
        $otro = consulta('SELECT id_usuario,username,rol FROM Usuario WHERE email=?', [$correo])->fetch(
            PDO::FETCH_ASSOC,
        );
        exigir($otro && !bloqueado((int) $otro['id_usuario']), 'No encontramos esa cuenta.');
        $usuario = (int) $otro['id_usuario'];
        exigir(
            $usuario !== (int) $e['id_usuario'] && $otro['rol'] !== 'Administrador',
            'Esa persona ya tiene acceso completo.',
        );
        $clave = bin2hex(random_bytes(16));
        $n = consulta(
            "INSERT IGNORE INTO Colaborador(id_evento,id_usuario,estado,rol,permisos,invitador,clave,invitado)
            VALUES(?,?,'pendiente',?,?,?,?,?)",
            [$id, $usuario, $rol, $permisos, usuarioActual(), $clave, date('Y-m-d H:i:s')],
        )->rowCount();
        exigir($n === 1, 'Esta persona ya integra el equipo o tiene una invitación pendiente.', 409);
        // Sin id_evento en el aviso para no dar acceso anticipado a un evento privado.
        notificar(
            $usuario,
            'social',
            $_SESSION['username'] . ' te invitó a colaborar en ' . $e['titulo'],
            null,
            'equipo-' . $clave,
            'colaboracion',
            usuarioActual(),
        );
        $detalle = 'invitó a ' . $otro['username'] . ' como ' . $rol;
    } else {
        $usuario = entero($datos['usuario'] ?? null, 'Seleccioná un colaborador.');
        exigir($usuario !== (int) $e['id_usuario'], 'El organizador conserva el control del evento.', 403);
        $fila = consulta(
            'SELECT c.*,u.username FROM Colaborador c JOIN Usuario u ON u.id_usuario=c.id_usuario
            WHERE c.id_evento=? AND c.id_usuario=? FOR UPDATE',
            [$id, $usuario],
        )->fetch(PDO::FETCH_ASSOC);
        exigir((bool) $fila, 'La persona ya no integra el equipo.', 404);
        $pendiente = $fila['estado'] === 'pendiente';
        if ($accion === 'quitar-colaborador' || $accion === 'cancelar-invitacion') {
            exigir(
                $pendiente === ($accion === 'cancelar-invitacion'),
                'El estado cambió. Actualizá la página.',
                409,
            );
            if ($pendiente) {
                cerrarAvisoEquipo($fila);
            }
            consulta('DELETE FROM Colaborador WHERE id_evento=? AND id_usuario=?', [$id, $usuario]);
            $detalle =
                ($pendiente ? 'canceló la invitación de ' : 'quitó del equipo a ') . $fila['username'];
        } elseif ($accion === 'permisos-colaborador') {
            exigir(!$pendiente, 'Cancelá la invitación y creá otra con los nuevos permisos.');
            [$rol, $permisos] = condicionesEquipo($datos);
            consulta('UPDATE Colaborador SET rol=?,permisos=? WHERE id_evento=? AND id_usuario=?', [
                $rol,
                $permisos,
                $id,
                $usuario,
            ]);
            $detalle = 'actualizó el rol y los permisos de ' . $fila['username'] . ' (' . $rol . ')';
        } else {
            $suspender = $datos['suspender'] ?? null;
            exigir(!$pendiente && is_bool($suspender), 'Elegí un integrante activo o suspendido.');
            consulta('UPDATE Colaborador SET estado=? WHERE id_evento=? AND id_usuario=?', [
                $suspender ? 'suspendido' : 'activo',
                $id,
                $usuario,
            ]);
            $detalle = ($suspender ? 'suspendió a ' : 'reactivó a ') . $fila['username'];
        }
    }
    actividadEquipo($id, $accion, $detalle);
    $pdo->commit();
}
