<?php
// El identificador de un enlace siempre es el del evento. Nunca se incluye el código en la URL.
function estadoEntrada(array $t, int $ahora): string
{
    if ($t['cancelado']) {
        return 'cancelada';
    }
    if ($t['usada']) {
        return 'usada';
    }
    if (fechaFin($t) < $ahora) {
        return 'vencida';
    }
    if ($t['estado'] !== 'Aprobado' || !$t['visible']) {
        return 'inactiva';
    }
    return $t['fecha'] <= date('Y-m-d', $ahora) ? 'hoy' : 'proxima';
}

function misEntradas(int $uid, int $id = 0): array
{
    exigir($uid > 0, 'Ingresá para ver tus entradas.', 401);
    $ahora = time();
    $filas = consulta(
        "SELECT t.id,t.id_evento,t.fecha emitida,t.modo,t.importe,t.usada,t.token,
        e.titulo,e.fecha,e.hora,e.fecha_fin,e.hora_fin,e.estado,e.imagen,c.nombre categoria,
        u.nombre_lugar,u.direccion,COALESCE(x.ciudad,'') ciudad,COALESCE(x.cancelado,0) cancelado,
        COALESCE(e.latitud,u.latitud) lat,COALESCE(e.longitud,u.longitud) lng,
        (" .
            condicionEventosVisibles() .
            ") visible
        FROM Entrada t JOIN Evento e ON e.id_evento=t.id_evento
        LEFT JOIN EventoExtra x ON e.id_evento=x.id_evento
        JOIN Categoria c ON c.id_categoria=e.id_categoria JOIN Ubicacion u ON u.id_ubicacion=e.id_ubicacion
        WHERE t.id_usuario=?" .
            ($id ? ' AND t.id_evento=?' : '') .
            ' ORDER BY e.fecha,e.hora,t.id',
        $id ? [$uid, $id] : [$uid],
    );
    $entradas = [];
    foreach ($filas as $t) {
        $t['id_evento'] = (int) $t['id_evento'];
        $t['visible'] = (bool) $t['visible'];
        $t['situacion'] = estadoEntrada($t, $ahora);
        $t['inicio'] = strtotime($t['fecha'] . ' ' . $t['hora']);
        $t['fin'] = fechaFin($t);
        if (!in_array($t['situacion'], ['hoy', 'proxima'], true)) {
            unset($t['token']);
        }
        if (!$t['visible']) {
            $t['titulo'] = 'Evento no disponible';
            $t['imagen'] = $t['ciudad'] = $t['nombre_lugar'] = $t['direccion'] = $t['categoria'] = '';
            $t['lat'] = $t['lng'] = null;
        } else {
            if ($t['ciudad'] === '') {
                $t['ciudad'] = ciudadTarjetaAnterior($t);
            }
            $t['imagen'] = portadaDisponible($t['imagen'] ?? '');
        }
        $entradas[] = $t;
    }
    exigir(!$id || (bool) $entradas, 'No encontramos esa entrada en tu cuenta.', 404);
    return ['entradas' => $entradas, 'ahora' => $ahora, 'hoy' => date('Y-m-d', $ahora)];
}

function entradasParaHoy(int $uid): int
{
    return (int) consulta(
        "SELECT COUNT(*) FROM Entrada t JOIN Evento e ON e.id_evento=t.id_evento
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento WHERE t.id_usuario=? AND t.usada IS NULL
        AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0 AND e.fecha<=?
        AND TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))>=?
        AND " . condicionEventosVisibles(),
        [$uid, date('Y-m-d'), date('Y-m-d H:i:s')],
    )->fetchColumn();
}

// El evento se bloquea hasta registrar entrada y cupón juntos. Un reintento no consume otro uso.
function emitirEntrada(int $id, int $usuario, array $datos): void
{
    global $pdo;
    $pdo->beginTransaction();
    consulta('SELECT id_evento FROM Evento WHERE id_evento=? FOR UPDATE', [$id]);
    $evento = obtenerEvento($id);
    $activo = $evento['estado'] === 'Aprobado' && !$evento['cancelado'] && fechaFin($evento) >= time();
    exigir($activo, 'El evento no está aprobado, ya terminó o fue cancelado.');

    $existente = consulta('SELECT id FROM Entrada WHERE id_usuario=? AND id_evento=?', [
        $usuario,
        $id,
    ])->fetchColumn();
    if ($existente) {
        $pdo->commit();
        return;
    }
    if ($evento['cupo']) {
        $emitidas = consulta('SELECT COUNT(*) FROM Entrada WHERE id_evento=?', [$id])->fetchColumn();
        exigir($emitidas < $evento['cupo'], 'No quedan entradas.');
    }

    $importe = (float) $evento['precio_uyu'];
    $codigo = strtoupper(texto($datos['cupon'] ?? '', 31));
    if ($codigo !== '') {
        $importe = canjearCupon($id, $codigo, $importe);
    }
    $modo = $importe > 0 ? 'demostracion' : 'gratis';
    consulta('INSERT INTO Entrada(id_usuario,id_evento,token,importe,modo) VALUES(?,?,?,?,?)', [
        $usuario,
        $id,
        bin2hex(random_bytes(24)),
        $importe,
        $modo,
    ]);
    notificar(
        $usuario,
        'cambios',
        'Tu entrada está disponible: ' . $evento['titulo'],
        $id,
        null,
        'entrada',
    );
    $pdo->commit();
}

class EntradaUtilizada extends RuntimeException {}

function validarEntrada(int $id, string $token): array
{
    $e = eventoGestionable($id, 'acceso');
    exigir(!$e['cancelado'], 'El evento está cancelado.');
    exigir($e['estado'] === 'Aprobado', 'El evento no está aprobado.');
    exigir(fechaFin($e) >= time(), 'La entrada venció. El evento ya terminó.');
    if (str_starts_with($token, 'ivento:')) {
        $token = substr($token, 7);
    }
    // Validar y marcar en una sola operación, incluso si dos personas escanean a la vez.
    $ahora = date('Y-m-d H:i:s');
    $filas = consulta(
        "UPDATE Entrada t JOIN Evento e ON e.id_evento=t.id_evento
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento SET t.usada=?
        WHERE t.token=? AND t.id_evento=? AND t.usada IS NULL AND e.estado='Aprobado'
        AND COALESCE(x.cancelado,0)=0 AND TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))>=?",
        [$ahora, $token, $id, $ahora],
    )->rowCount();
    $titular = consulta(
        'SELECT t.id_usuario,u.username,t.usada ingreso FROM Entrada t
        JOIN Usuario u ON u.id_usuario=t.id_usuario WHERE t.id_evento=? AND t.token=?',
        [$id, $token],
    )->fetch(PDO::FETCH_ASSOC);
    if (!$filas && !empty($titular['ingreso'])) {
        throw new EntradaUtilizada(
            'Ingreso registrado el ' . date('d/m/Y · H:i:s', strtotime($titular['ingreso'])) . '.',
            400,
        );
    }
    exigir($filas === 1 && $titular, 'Entrada inválida o de otro evento.');
    actividadEquipo($id, 'entrada', 'validó entradas');
    return $titular;
}
