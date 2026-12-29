<?php
// Mis publicaciones es una vista personal, incluso para administradores.
function publicacionesDelUsuario(): array
{
    $uid = usuarioActual();
    exigir($uid > 0, 'Ingresá para ver tus publicaciones.', 401);
    $filas = consulta(
        "SELECT e.id_evento,e.titulo,e.tipo_publicacion,e.fecha,e.hora,e.fecha_fin,e.hora_fin,
            e.imagen,e.estado,e.id_usuario,a.username organizador,c.nombre categoria,u.nombre_lugar,u.direccion,
            COALESCE(e.latitud,u.latitud) lat,COALESCE(e.longitud,u.longitud) lng,
            COALESCE(x.ciudad,'') ciudad,COALESCE(x.cancelado,0) cancelado,COALESCE(x.visibilidad,'publico') visibilidad,x.cupo,
            (SELECT COUNT(*) FROM Participacion p WHERE p.id_evento=e.id_evento AND p.estado='voy') asistentes,
            (SELECT COUNT(*) FROM EventoFavorito f WHERE f.id_evento=e.id_evento) guardados,
            (SELECT AVG(v.estrellas) FROM Valoracion v WHERE v.id_evento=e.id_evento) valoracion,
            co.rol rol_equipo,co.permisos permisos_equipo,r.motivo rechazo
        FROM Evento e JOIN Usuario a ON a.id_usuario=e.id_usuario JOIN Categoria c ON c.id_categoria=e.id_categoria
        JOIN Ubicacion u ON u.id_ubicacion=e.id_ubicacion LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento
        LEFT JOIN RechazoEvento r ON r.id_evento=e.id_evento AND e.estado='Rechazado'
        LEFT JOIN Colaborador co ON co.id_evento=e.id_evento AND co.id_usuario=? AND co.estado='activo'
        WHERE e.id_usuario=? OR co.id_usuario IS NOT NULL
        ORDER BY e.id_evento DESC",
        [$uid, $uid],
    )->fetchAll(PDO::FETCH_ASSOC);
    exigir(
        $filas || in_array($_SESSION['rol'], ['Administrador', 'Organizador'], true),
        'No tenés publicaciones asignadas.',
        403,
    );
    foreach ($filas as &$e) {
        $e['id_evento'] = (int) $e['id_evento'];
        $e['propia'] = (int) $e['id_usuario'] === $uid;
        $e['permisos'] = permisosEvento($e);
        unset($e['permisos_equipo']);
        if (!in_array('editar', $e['permisos'], true)) {
            unset($e['rechazo']);
        }
        if (!in_array('estadisticas', $e['permisos'], true)) {
            unset($e['guardados']);
        }
        $e['cancelado'] = (bool) $e['cancelado'];
        $e['pasado'] = fechaFin($e) < time();
        if (trim($e['ciudad']) === '') {
            $e['ciudad'] = ciudadTarjetaAnterior($e);
        }
        $e['imagen'] = portadaDisponible($e['imagen'] ?? '');
        unset($e['direccion'], $e['lat'], $e['lng'], $e['id_usuario']);
    }
    return $filas;
}

function gestionPublicacion(int $id): array
{
    $e = obtenerEvento($id);
    exigir(puedeGestionar($e), 'No tenés permiso para gestionar esta publicación.', 403);
    $permisos = permisosEvento($e);
    $equipo = in_array('equipo', $permisos, true);
    // El panel rápido solo necesita saber qué enlaces mostrar.
    return compact('equipo', 'permisos');
}
