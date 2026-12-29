<?php
// El directorio y el ranking comparten los mismos recuentos y reglas de privacidad.
function directorioComunidad(int $uid): array
{
    $filas = consulta(
        "SELECT u.id_usuario,u.username,u.rol,p.avatar,p.ubicacion,x.intereses,
        COALESCE(v.ciudad,0) ciudad,COALESCE(v.intereses,1) verIntereses,COALESCE(v.insignias,1) insignias,
        COALESCE(v.puntos,1) puntos,COALESCE(v.ranking,1) ranking,COALESCE(v.seguidores,1) permiteSeguir,
        COALESCE(a.n,0) asistencias,COALESCE(e.n,0) creados,COALESCE(f.n,0) fotos,
        EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.origen=? AND r.destino=u.id_usuario AND r.tipo='seguir') siguiendo,
        EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.destino=? AND r.origen=u.id_usuario AND r.tipo='seguir') meSigue
        FROM Usuario u LEFT JOIN PerfilUsuario p ON p.id_usuario=u.id_usuario
        LEFT JOIN PerfilExtra x ON x.id_usuario=u.id_usuario LEFT JOIN PrivacidadPerfil v ON v.id_usuario=u.id_usuario
        LEFT JOIN (SELECT id_usuario,COUNT(*) n FROM Asistencia GROUP BY id_usuario) a ON a.id_usuario=u.id_usuario
        LEFT JOIN (SELECT id_usuario,COUNT(*) n FROM Evento WHERE estado='Aprobado' GROUP BY id_usuario) e ON e.id_usuario=u.id_usuario
        LEFT JOIN (SELECT id_usuario,COUNT(*) n FROM FotoEvento WHERE visible=1 GROUP BY id_usuario) f ON f.id_usuario=u.id_usuario
        WHERE NOT EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.tipo='bloquear'
            AND ((r.origen=? AND r.destino=u.id_usuario) OR (r.destino=? AND r.origen=u.id_usuario)))
        ORDER BY u.username,u.id_usuario",
        [$uid, $uid, $uid, $uid],
    );
    $personas = $puntajes = [];
    $intereses = '';
    foreach ($filas as $fila) {
        $id = (int) $fila['id_usuario'];
        $logros = calcularLogros($fila['asistencias'], $fila['creados'], $fila['fotos']);
        $p = ['id_usuario' => $id, 'username' => $fila['username'], 'avatar' => $fila['avatar']];
        if ($fila['ranking']) {
            $puntajes[$id] = $logros['puntos'];
        }
        if ($id === $uid) {
            $intereses = $fila['intereses'] ?? '';
        }
        $p['siguiendo'] = (bool) $fila['siguiendo'];
        $p['meSigue'] = (bool) $fila['meSigue'];
        $p['permiteSeguir'] = (bool) $fila['permiteSeguir'];
        $p['organizador'] = $fila['rol'] === 'Organizador' || $fila['creados'] > 0;
        if ($fila['ciudad'] && isset(CIUDADES_PERFIL[$fila['ubicacion']])) {
            $p['ciudad'] = $fila['ubicacion'];
        }
        if ($fila['verIntereses']) {
            $p['intereses'] = $fila['intereses'] ?? '';
        }
        $personas[$id] =
            $p +
            logrosPublicos($logros, [
                'insignias' => $fila['insignias'],
                'puntos' => $fila['puntos'],
                'asistencias' => false,
            ]);
    }
    arsort($puntajes, SORT_NUMERIC);
    $ranking = [];
    $puesto = 0;
    foreach ($puntajes as $id => $puntos) {
        $puesto++;
        if ($puesto <= 10 || $id === $uid) {
            $ranking[] = $personas[$id] + ['puesto' => $puesto, 'puntos' => null];
        }
    }
    return compact('personas', 'ranking', 'intereses');
}

function rankingComunidad(): array
{
    return directorioComunidad(usuarioActual())['ranking'];
}

function datosComunidad(int $uid): array
{
    exigir($uid > 0, 'Ingresá para ver la comunidad.', 401);
    $d = directorioComunidad($uid);
    $personas = $d['personas'];
    $grupos = consulta(
        "SELECT g.*,s.icono,s.color FROM Grupo g JOIN MiembroGrupo m ON m.id_grupo=g.id
        LEFT JOIN GrupoEstilo s ON s.id_grupo=g.id WHERE m.id_usuario=? ORDER BY g.id DESC",
        [$uid],
    )->fetchAll(PDO::FETCH_ASSOC);
    $grupos = array_column($grupos, null, 'id');
    foreach ($grupos as &$grupo) {
        $grupo['integrantes'] = [];
        $grupo['eventos'] = [];
    }
    unset($grupo);
    if ($grupos) {
        $miembros = consulta(
            'SELECT m.id_grupo,m.id_usuario FROM MiembroGrupo m JOIN MiembroGrupo yo
            ON yo.id_grupo=m.id_grupo WHERE yo.id_usuario=?',
            [$uid],
        );
        foreach ($miembros as $m) {
            $id = (int) $m['id_usuario'];
            if (isset($personas[$id])) {
                $grupos[$m['id_grupo']]['integrantes'][] = $id;
            }
        }
    }
    // Volver a comprobar visibilidad aunque el plan fuera público al compartirlo.
    $publicos = listarEventos(" AND e.estado='Aprobado' AND COALESCE(x.visibilidad,'publico')='publico'");
    $planes = $feed = [];
    foreach ($publicos as $e) {
        $autor = $personas[$e['id_usuario']] ?? null;
        if (!$autor) {
            continue;
        }
        unset($e['codigo'], $e['recorrido'], $e['descripcion']);
        $planes[$e['id_evento']] = $e;
        if ($autor['siguiendo']) {
            $feed[] = $e;
        }
    }
    if ($grupos) {
        $compartidos = consulta(
            "SELECT ge.id_grupo,ge.id_evento,p.id_usuario FROM GrupoEvento ge
            JOIN MiembroGrupo yo ON yo.id_grupo=ge.id_grupo AND yo.id_usuario=?
            LEFT JOIN Participacion p ON p.id_evento=ge.id_evento AND p.estado='voy'
            AND EXISTS(SELECT 1 FROM MiembroGrupo mg WHERE mg.id_grupo=ge.id_grupo AND mg.id_usuario=p.id_usuario)",
            [$uid],
        );
        foreach ($compartidos as $fila) {
            $evento = (int) $fila['id_evento'];
            $g = $fila['id_grupo'];
            if (!isset($grupos[$g], $planes[$evento])) {
                continue;
            }
            $grupos[$g]['eventos'][$evento] ??= 0;
            if (isset($personas[$fila['id_usuario']])) {
                $grupos[$g]['eventos'][$evento]++;
            }
        }
    }
    foreach ($grupos as &$grupo) {
        $grupo['miembros'] = count($grupo['integrantes']);
        $grupo['eventos'] = (object) $grupo['eventos'];
    }
    unset($grupo);
    $d['yo'] = $personas[$uid];
    unset($personas[$uid]);
    $d['personas'] = array_values($personas);
    $d['grupos'] = array_values($grupos);
    $d['feed'] = $feed;
    $d['eventos'] = array_values($planes);
    return $d;
}

// El controlador abre una transacción antes de modificar el grupo o su invitación.
function gestionarGrupo(string $accion, int $uid, int $id, array $datos): int
{
    global $pdo;
    if ($accion === 'grupo-unir') {
        $codigo = texto($datos['codigo'] ?? '', 21);
        $g = consulta('SELECT * FROM Grupo WHERE codigo=? FOR UPDATE', [$codigo])->fetch(PDO::FETCH_ASSOC);
        exigir($g && !bloqueado((int) $g['id_usuario']), 'Código de grupo inválido o vencido.');
        consulta('INSERT IGNORE INTO MiembroGrupo(id_grupo,id_usuario) VALUES(?,?)', [$g['id'], $uid]);
        return (int) $g['id'];
    }
    if ($accion === 'grupo-evento') {
        $evento = $id;
        $id = entero($datos['grupo'] ?? null, 'El grupo no es válido.');
    }
    if ($accion !== 'grupo') {
        $g = consulta(
            'SELECT g.* FROM Grupo g JOIN MiembroGrupo m ON g.id=m.id_grupo WHERE g.id=? AND m.id_usuario=? FOR UPDATE',
            [$id, $uid],
        )->fetch(PDO::FETCH_ASSOC);
        exigir((bool) $g, 'No pertenecés a este grupo.', 403);
        $propio = (int) $g['id_usuario'] === $uid;
        if (!in_array($accion, ['grupo-evento', 'grupo-salir'], true)) {
            exigir($propio, 'Solo quien administra el grupo puede hacer esto.', 403);
        }
    }
    switch ($accion) {
        case 'grupo':
        case 'grupo-editar':
            $nombre = texto($datos['nombre'] ?? '', 100);
            $descripcion = texto($datos['descripcion'] ?? '', 300);
            exigir($nombre !== '', 'Ingresá un nombre para el grupo.');
            $icono = $datos['icono'] ?? 'comunidad';
            $color = $datos['color'] ?? 'violeta';
            validarEstilo($icono, $color);
            if ($accion === 'grupo') {
                consulta('INSERT INTO Grupo(id_usuario,nombre,descripcion,codigo) VALUES(?,?,?,?)', [
                    $uid,
                    $nombre,
                    $descripcion,
                    bin2hex(random_bytes(6)),
                ]);
                $id = (int) $pdo->lastInsertId();
                consulta('INSERT INTO MiembroGrupo(id_grupo,id_usuario) VALUES(?,?)', [$id, $uid]);
            } else {
                consulta('UPDATE Grupo SET nombre=?,descripcion=? WHERE id=?', [
                    $nombre,
                    $descripcion,
                    $id,
                ]);
            }
            consulta(
                'INSERT INTO GrupoEstilo(id_grupo,icono,color) VALUES(?,?,?) ON DUPLICATE KEY UPDATE icono=VALUES(icono),color=VALUES(color)',
                [$id, $icono, $color],
            );
            break;
        case 'grupo-evento':
            $e = obtenerEvento($evento);
            exigir(
                $e['visibilidad'] === 'publico' && $e['estado'] === 'Aprobado',
                'Solo se pueden compartir eventos públicos aprobados.',
            );
            consulta('INSERT IGNORE INTO GrupoEvento(id_grupo,id_evento) VALUES(?,?)', [$id, $evento]);
            break;
        case 'grupo-quitar-evento':
            consulta('DELETE FROM GrupoEvento WHERE id_grupo=? AND id_evento=?', [
                $id,
                entero($datos['evento'] ?? null, 'Elegí un evento.'),
            ]);
            break;
        case 'grupo-salir':
            exigir(!$propio, 'Transferí la administración antes de salir.');
            consulta('DELETE FROM MiembroGrupo WHERE id_grupo=? AND id_usuario=?', [$id, $uid]);
            break;
        case 'grupo-eliminar':
            consulta('DELETE FROM Grupo WHERE id=? AND id_usuario=?', [$id, $uid]);
            break;
        case 'grupo-transferir':
        case 'grupo-expulsar':
        case 'grupo-codigo':
            if ($accion !== 'grupo-codigo') {
                $otro = entero($datos['usuario'] ?? null, 'Elegí un integrante.');
                exigir(
                    $otro !== $uid &&
                        consulta('SELECT 1 FROM MiembroGrupo WHERE id_grupo=? AND id_usuario=?', [
                            $id,
                            $otro,
                        ])->fetchColumn(),
                    'Integrante inválido.',
                );
                if ($accion === 'grupo-transferir') {
                    exigir(!bloqueado($otro), 'Integrante no disponible.');
                    consulta('UPDATE Grupo SET id_usuario=? WHERE id=?', [$otro, $id]);
                } else {
                    consulta('DELETE FROM MiembroGrupo WHERE id_grupo=? AND id_usuario=?', [$id, $otro]);
                }
            }
            consulta('UPDATE Grupo SET codigo=? WHERE id=?', [bin2hex(random_bytes(6)), $id]);
            break;
        default:
            exigir(false, 'Acción de grupo inválida.');
    }
    return $id;
}
