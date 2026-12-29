<?php
// Ejecutar con php tests/seguridad.php --publicaciones.
if (PHP_SAPI !== 'cli' || !isset($prefijo, $tmp, $id)) {
    exit();
}
$correoEquipo = $prefijo . '-equipo@example.invalid';
try {
    qSeg("UPDATE Usuario SET rol='Organizador' WHERE id_usuario=? AND username=?", [$id, $prefijo]);
    qSeg("INSERT INTO Usuario(username,email,password,rol) VALUES(?,?,?,'Usuario')", [
        $prefijo,
        $correoEquipo,
        password_hash($password, PASSWORD_DEFAULT),
    ]);
    $equipo = (int) $pdo->lastInsertId();
    $usuarios[] = $equipo;
    qSeg('INSERT INTO Ubicacion(nombre_lugar,direccion,latitud,longitud) VALUES(?,?,-34.435,-57.43541)', [
        'Plaza principal',
        $prefijo,
    ]);
    $ubicacion = (int) $pdo->lastInsertId();
    $categoria = (int) qSeg('SELECT MIN(id_categoria) FROM Categoria')->fetchColumn();
    $fecha = date('Y-m-d', strtotime('+10 days'));
    $datos = [
        'titulo' => 'Festival de música en la plaza',
        'descripcion' => 'Encuentro de bandas locales',
        'hora' => '18:30',
        'fecha' => $fecha,
        'latitud' => '-34.435',
        'longitud' => '-57.43541',
        'precio_uyu' => 0,
        'edad_minima' => 0,
        'tipo_publicacion' => 'Evento',
        'imagen' => 'public/img/demo/musica.jpg',
    ];
    $ids = [];
    foreach (['Aprobado', 'Pendiente', 'Rechazado'] as $i => $estadoQa) {
        qSeg(
            "INSERT INTO Evento(titulo,descripcion,fecha,hora,estado,imagen,id_usuario,id_categoria,id_ubicacion,latitud,longitud)
            VALUES(?,?,?,'18:30',?,?,?,?,?,-34.435,-57.43541)",
            [
                [$datos['titulo'], 'Feria de artesanías', 'Noche de teatro'][$i],
                $datos['descripcion'],
                $fecha,
                $estadoQa,
                $i === 0 ? $datos['imagen'] : '',
                $id,
                $categoria,
                $ubicacion,
            ],
        );
        $ids[] = $evento = (int) $pdo->lastInsertId();
        qSeg("INSERT INTO EventoExtra(id_evento,visibilidad,ciudad) VALUES(?,'privado','Juan Lacaze')", [
            $evento,
        ]);
    }
    qSeg('INSERT INTO RechazoEvento(id_evento,motivo) VALUES(?,?)', [
        $ids[2],
        'Revisá la hora de inicio en el afiche.',
    ]);
    qSeg("INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(?,?,'voy')", [$equipo, $ids[0]]);
    qSeg('INSERT INTO EventoFavorito(id_usuario,id_evento) VALUES(?,?)', [$equipo, $ids[0]]);
    $listaQa = 'api&accion=publicaciones';
    $jsonQa = fn($url, $jar) => json_decode(webSeg($url, $jar)['html'], true, 512, JSON_THROW_ON_ERROR);
    $accionQa = fn($accion) => 'api&accion=' . $accion . '&id=' . $ids[0];
    comprobarSeg(
        webSeg('publicaciones', $a)['status'] === 302 && webSeg($listaQa, $a)['status'] === 401,
        'Acceso privado',
    );
    loginSeg($a, $email, $password);
    loginSeg($b, $correoEquipo, $password);
    $csrfA = csrfSeg('login', $a);
    $csrfB = csrfSeg('login', $b);
    $postQa = fn($accion, $datos) => webSeg($accionQa($accion), $a, $datos, false, $csrfA);
    comprobarSeg(
        str_contains(webSeg('menu', $a)['html'], 'Mis publicaciones') &&
            webSeg('publicaciones', $a)['status'] === 200,
        'Acceso desde Mi espacio',
    );
    $cuponesQa = 'cupones&id=' . $ids[0];
    comprobarSeg(
        webSeg($cuponesQa, $a)['status'] === 200 && webSeg($cuponesQa, $b)['status'] === 302,
        'Los asistentes no gestionan descuentos',
    );
    $informe = 'estadisticas&id=' . $ids[0];
    comprobarSeg(
        webSeg($informe, $a)['status'] === 200 && webSeg($informe, $b)['status'] === 302,
        'El informe del evento requiere permisos de gestión',
    );
    $acceso = 'control-acceso&id=' . $ids[0];
    comprobarSeg(
        webSeg($acceso, $a)['status'] === 200 && webSeg($acceso, $b)['status'] === 302,
        'Pantalla de acceso restringida al equipo',
    );
    $propias = $jsonQa($listaQa, $a)['publicaciones'];
    comprobarSeg(
        count($propias) === 3 &&
            $propias[2]['propia'] &&
            $propias[2]['asistentes'] == 1 &&
            $propias[2]['guardados'] == 1,
        'Solo propias y métricas de participación',
    );
    comprobarSeg(
        webSeg($listaQa, $b)['status'] === 403 && webSeg('publicaciones', $b)['status'] === 302,
        'Sin permisos ni acceso de gestión por ser asistente',
    );
    $equipoQa = 'colaboradores&id=' . $ids[0];
    $postB = fn($accion, $datos) => webSeg($accionQa($accion), $b, $datos, false, $csrfB)['status'];
    $invitar = fn() => $postQa('colaborador', ['email' => $correoEquipo, 'rol' => 'Control de acceso'])[
        'status'
    ];
    $invitacion = fn() => $jsonQa('api&accion=notificaciones', $b)['invitacionesEquipo'][0]['clave'] ?? '';
    comprobarSeg(
        webSeg($equipoQa, $a)['status'] === 200 && $invitar() === 200 && $invitar() === 409,
        'Solo una invitación pendiente por cuenta',
    );
    $clave = $invitacion();
    comprobarSeg(
        $clave !== '' &&
            webSeg($listaQa, $b)['status'] === 403 &&
            webSeg($accionQa('evento'), $b)['status'] === 404 &&
            str_contains(webSeg('menu', $b)['html'], 'Invitaciones al equipo'),
        'Invitación privada visible en Mi espacio sin acceso al evento',
    );
    comprobarSeg(
        $postQa('cancelar-invitacion', ['usuario' => $equipo])['status'] === 200 &&
            $invitar() === 200 &&
            $postB('responder-equipo', ['aceptar' => true, 'clave' => $clave]) === 409,
        'La invitación cancelada no autoriza una nueva',
    );
    comprobarSeg(
        $postB('responder-equipo', ['aceptar' => false, 'clave' => $invitacion()]) === 200 &&
            $invitacion() === '' &&
            $invitar() === 200,
        'Rechazar y volver a invitar',
    );
    comprobarSeg(
        $postB('responder-equipo', ['aceptar' => true, 'clave' => $invitacion()]) === 200,
        'Aceptar habilita la colaboración',
    );
    comprobarSeg(
        webSeg($acceso, $b)['status'] === 200 &&
            webSeg($informe, $b)['status'] === 302 &&
            webSeg($cuponesQa, $b)['status'] === 302 &&
            webSeg($equipoQa, $b)['status'] === 302,
        'Puerta solo habilita asistentes',
    );
    comprobarSeg(
        $postB('cancelar', ['cancelado' => 1]) === 403 &&
            $postB('guardar-evento', []) === 403 &&
            $postB('cupon', ['codigo' => 'AB', 'descuento' => 10]) === 403 &&
            webSeg($accionQa('estadisticas'), $b)['status'] === 403,
        'Las rutas de escritura y consulta respetan los permisos',
    );
    comprobarSeg(
        $postQa('permisos-colaborador', [
            'usuario' => $equipo,
            'rol' => 'Analista',
            'permisos' => ['equipo'],
        ])['status'] === 400,
        'La administración del equipo no se puede delegar',
    );
    comprobarSeg(
        $postQa('permisos-colaborador', [
            'usuario' => $equipo,
            'rol' => 'Analista',
            'permisos' => ['estadisticas', 'cupones'],
        ])['status'] === 200 &&
            webSeg($accionQa('asistentes'), $b)['status'] === 403 &&
            !isset($jsonQa($accionQa('gestion-publicacion'), $b)['asistentes']) &&
            webSeg($informe, $b)['status'] === 200,
        'Permisos personalizados sin exponer asistentes',
    );
    comprobarSeg(
        $postQa('suspender-colaborador', ['usuario' => $equipo, 'suspender' => true])['status'] === 200 &&
            webSeg($listaQa, $b)['status'] === 403 &&
            webSeg($accionQa('evento'), $b)['status'] === 404,
        'Suspender revoca acceso incluso a la ficha privada',
    );
    comprobarSeg(
        $postQa('suspender-colaborador', ['usuario' => $equipo, 'suspender' => false])['status'] === 200 &&
            $postQa('permisos-colaborador', ['usuario' => $equipo, 'rol' => 'Coorganizador'])['status'] ===
                200 &&
            $postB('cancelar', ['cancelado' => 1]) === 403,
        'Reactivar y cambiar el rol sin delegar la cancelación',
    );
    comprobarSeg(
        count($jsonQa($accionQa('colaboradores'), $a)['actividad']) >= 8,
        'Historial de cambios del equipo',
    );
    comprobarSeg(
        webSeg($cuponesQa, $b)['status'] === 200 && $jsonQa($accionQa('cupones'), $b)['cupones'] === [],
        'El colaborador asignado accede a cupones',
    );
    $asignadas = $jsonQa($listaQa, $b)['publicaciones'];
    comprobarSeg(
        count($asignadas) === 1 && !$asignadas[0]['propia'] && $asignadas[0]['id_evento'] === $ids[0],
        'Solo colaboración asignada',
    );
    comprobarSeg(
        webSeg($informe, $b)['status'] === 200 && $jsonQa($accionQa('estadisticas'), $b)['guardados'] === 1,
        'El colaborador consulta estadísticas del evento asignado',
    );
    $csv = webSeg($accionQa('asistentes'), $b);
    comprobarSeg(
        str_contains($csv['headers'], 'text/csv') &&
            str_contains($csv['html'], 'Ingreso (Uruguay)') &&
            str_contains($csv['html'], $prefijo),
        'Colaborador descarga el historial CSV',
    );
    comprobarSeg(webSeg($acceso, $b)['status'] === 200, 'Colaborador accede a la pantalla de puerta');
    $gestion = $jsonQa($accionQa('gestion-publicacion'), $b);
    comprobarSeg(
        !$gestion['equipo'] &&
            !isset($gestion['colaboradores'], $gestion['asistentes']) &&
            in_array('acceso', $gestion['permisos'], true),
        'El panel rápido evita cargar listas de personas',
    );
    comprobarSeg(
        webSeg($accionQa('duplicar'), $b, [], false, $csrfB)['status'] === 403 &&
            webSeg($accionQa('quitar-colaborador'), $b, ['usuario' => $equipo], false, $csrfB)['status'] ===
                403,
        'Colaborar no habilita crear ni cambiar el equipo',
    );
    comprobarSeg(
        $postQa('quitar-colaborador', ['usuario' => $equipo])['status'] === 200 &&
            webSeg($listaQa, $b)['status'] === 403,
        'Revocar colaboración',
    );
    foreach ([true, false] as $valor) {
        comprobarSeg(
            $postQa('cancelar', ['cancelado' => $valor])['status'] === 200 &&
                $jsonQa($listaQa, $a)['publicaciones'][2]['cancelado'] === $valor,
            'Alternar cancelación',
        );
    }
    qSeg("UPDATE Usuario SET rol='Administrador' WHERE id_usuario=? AND username=?", [$equipo, $prefijo]);
    loginSeg($otro, $correoEquipo, $password);
    comprobarSeg($jsonQa($listaQa, $otro)['publicaciones'] === [], 'Administrador tiene su lista personal');
    $admin = 'admin/eventos/editar&id=' . $ids[0];
    $rechazar = $datos + [
        'estado' => 'Rechazado',
        'id_categoria' => $categoria,
        'id_ubicacion' => $ubicacion,
    ];
    comprobarSeg(
        str_contains(postSeg($admin, $otro, $rechazar)['html'], 'Explicá qué debe corregir'),
        'Motivo obligatorio',
    );
    $motivo = 'Corregí la hora.';
    $resp = postSeg($admin, $otro, $rechazar + ['motivo_rechazo' => $motivo]);
    comprobarSeg(
        $resp['status'] === 302 && $jsonQa($accionQa('evento'), $a)['evento']['rechazo'] === $motivo,
        'Rechazo visible en edición',
    );
    $r = $postQa(
        'guardar-evento',
        $datos + [
            'categoria' => $categoria,
            'lugar' => 'Plaza principal',
            'direccion' => $prefijo,
            'visibilidad' => 'privado',
        ],
    );
    $actualizada = $jsonQa($listaQa, $a)['publicaciones'][2];
    comprobarSeg(
        $r['status'] === 200 &&
            $actualizada['estado'] === 'Pendiente' &&
            !$actualizada['rechazo'] &&
            !qSeg('SELECT 1 FROM RechazoEvento WHERE id_evento=?', [$ids[0]])->fetchColumn(),
        'Reenviar a moderación y retirar motivo',
    );
    $copia = json_decode($postQa('duplicar', [])['html'], true);
    comprobarSeg(
        isset($copia['id']) && $jsonQa($listaQa, $a)['publicaciones'][0]['estado'] === 'Pendiente',
        'Duplicar como pendiente',
    );
} finally {
    qSeg('DELETE FROM Evento WHERE id_usuario=?', [$id]);
    qSeg('DELETE FROM Ubicacion WHERE direccion=?', [$prefijo]);
    if (isset($equipo)) {
        expirarLimitesSeg($equipo, $correoEquipo);
    }
}
