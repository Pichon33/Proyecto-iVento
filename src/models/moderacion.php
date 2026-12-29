<?php
const ESTADOS_REPORTE = ['abierto', 'revisando', 'resuelto', 'descartado'];
const TIPOS_REPORTE = ['evento', 'usuario', 'comentario', 'foto'];

function listadoReportes(array $filtros): array
{
    exigir(esAdmin(), 'Acceso exclusivo para administración.', 403);
    $estado = $filtros['estado'] ?? (($filtros['pendientes'] ?? '') === '1' ? 'pendientes' : '');
    $tipo = $filtros['tipo'] ?? '';
    exigir(in_array($estado, ['', 'pendientes', ...ESTADOS_REPORTE], true), 'Estado inválido.');
    exigir(in_array($tipo, ['', ...TIPOS_REPORTE], true), 'Tipo de contenido inválido.');
    $where = ' WHERE 1=1';
    $valores = [];
    if ($tipo !== '') {
        $where .= ' AND tipo=?';
        $valores[] = $tipo;
    }
    // Límites locales inclusivos para la fecha elegida, aunque MySQL use otra zona horaria.
    foreach (['desde', 'hasta'] as $campo) {
        $fecha = $filtros[$campo] ?? '';
        if ($fecha === '') {
            continue;
        }
        exigir(
            is_string($fecha) &&
                preg_match('/^\d{4}-\d\d-\d\d$/D', $fecha) &&
                checkdate(
                    (int) substr($fecha, 5, 2),
                    (int) substr($fecha, 8, 2),
                    (int) substr($fecha, 0, 4),
                ),
            'Fecha inválida.',
        );
        $dia = new DateTimeImmutable($fecha);
        $where .= $campo === 'desde' ? ' AND fecha>=FROM_UNIXTIME(?)' : ' AND fecha<FROM_UNIXTIME(?)';
        $valores[] = ($campo === 'desde' ? $dia : $dia->modify('+1 day'))->getTimestamp();
    }
    exigir(
        empty($filtros['hasta']) || ($filtros['desde'] ?? '') <= $filtros['hasta'],
        'La fecha final debe ser igual o posterior a la inicial.',
    );
    $totales = array_fill_keys(ESTADOS_REPORTE, 0);
    foreach (
        consulta("SELECT estado,COUNT(*) cantidad FROM Reporte $where GROUP BY estado", $valores)
        as $fila
    ) {
        $totales[$fila['estado']] = (int) $fila['cantidad'];
    }
    $total = array_sum($totales);
    if ($estado === 'pendientes') {
        $total = $totales['abierto'] + $totales['revisando'];
        $where .= " AND estado IN ('abierto','revisando')";
    } elseif ($estado !== '') {
        $total = $totales[$estado];
        $where .= ' AND estado=?';
        $valores[] = $estado;
    }
    $paginas = max(1, (int) ceil($total / 12));
    $pagina = min($paginas, entero($filtros['pagina'] ?? 1, 'Página inválida.'));
    $offset = ($pagina - 1) * 12;
    $reportes = consulta(
        "SELECT r.*,u.username,UNIX_TIMESTAMP(r.fecha) instante,
        CASE r.tipo WHEN 'evento' THEN e.titulo WHEN 'usuario' THEN p.username
            WHEN 'comentario' THEN ec.titulo WHEN 'foto' THEN ef.titulo END referencia
        FROM (SELECT * FROM Reporte $where ORDER BY fecha DESC,id DESC LIMIT 12 OFFSET $offset) r
        JOIN Usuario u ON u.id_usuario=r.id_usuario
        LEFT JOIN Evento e ON r.tipo='evento' AND e.id_evento=r.destino
        LEFT JOIN Usuario p ON r.tipo='usuario' AND p.id_usuario=r.destino
        LEFT JOIN Comentario c ON r.tipo='comentario' AND c.id=r.destino
        LEFT JOIN Evento ec ON ec.id_evento=c.id_evento
        LEFT JOIN FotoEvento f ON r.tipo='foto' AND f.id=r.destino
        LEFT JOIN Evento ef ON ef.id_evento=f.id_evento
        ORDER BY r.fecha DESC,r.id DESC",
        $valores,
    )->fetchAll(PDO::FETCH_ASSOC);
    return compact('reportes', 'totales', 'total', 'pagina', 'paginas');
}

function servirFotoReporte(int $id): void
{
    exigir(esAdmin(), 'Acceso exclusivo para administración.', 403);
    // El id es del reporte, nunca de un archivo arbitrario. Incluye fotos ya ocultas.
    $ruta = consulta(
        "SELECT f.imagen FROM Reporte r JOIN FotoEvento f ON f.id=r.destino
        WHERE r.id=? AND r.tipo='foto'",
        [$id],
    )->fetchColumn();
    exigir((bool) $ruta, 'Foto no disponible.', 404);
    servirArchivoFoto($ruta);
}

function detalleReporte(int $id): array
{
    exigir(esAdmin(), 'Acceso exclusivo para administración.', 403);
    $reporte = consulta(
        'SELECT r.*,u.username,UNIX_TIMESTAMP(r.fecha) instante FROM Reporte r
        JOIN Usuario u ON r.id_usuario=u.id_usuario WHERE r.id=?',
        [$id],
    )->fetch(PDO::FETCH_ASSOC);
    exigir((bool) $reporte, 'Reporte no encontrado.', 404);
    $sql = match ($reporte['tipo']) {
        'evento'
            => "SELECT e.titulo,e.descripcion texto,e.imagen,e.estado,e.fecha,e.hora,e.id_evento,u.username autor
            FROM Evento e JOIN Usuario u ON u.id_usuario=e.id_usuario WHERE e.id_evento=?",
        'usuario' => "SELECT u.username titulo,p.avatar imagen,x.bio texto FROM Usuario u
            LEFT JOIN PerfilUsuario p ON p.id_usuario=u.id_usuario LEFT JOIN PerfilExtra x ON x.id_usuario=u.id_usuario WHERE u.id_usuario=?",
        'comentario' => "SELECT e.id_evento,e.titulo,c.texto,c.visible,u.username autor FROM Comentario c
            JOIN Evento e ON e.id_evento=c.id_evento JOIN Usuario u ON u.id_usuario=c.id_usuario WHERE c.id=?",
        'foto'
            => "SELECT e.id_evento,e.titulo,f.descripcion texto,f.visible,u.username autor FROM FotoEvento f
            JOIN Evento e ON e.id_evento=f.id_evento JOIN Usuario u ON u.id_usuario=f.id_usuario WHERE f.id=?",
        default => null,
    };
    $vista = $sql ? consulta($sql, [$reporte['destino']])->fetch(PDO::FETCH_ASSOC) : null;
    $historial = consulta(
        'SELECT id,id_admin,administrador,anterior,estado,motivo,ocultado,UNIX_TIMESTAMP(fecha) instante
        FROM RevisionReporte WHERE id_reporte=? ORDER BY id DESC',
        [$id],
    )->fetchAll(PDO::FETCH_ASSOC);
    return ['reporte' => $reporte, 'vista' => $vista ?: null, 'historial' => $historial];
}

function revisarReporte(int $id, array $datos): void
{
    global $pdo;
    exigir(esAdmin(), 'Acceso exclusivo para administración.', 403);
    $estado = $datos['estado'] ?? '';
    $motivo = texto($datos['motivo'] ?? '', 501);
    $ocultar = $datos['ocultar'] ?? false;
    $revision = entero($datos['revision'] ?? null, 'Volvé a abrir el reporte.', 0);
    exigir(in_array($estado, ESTADOS_REPORTE, true), 'Estado inválido.');
    exigir(
        $motivo !== '' && mb_strlen($motivo) <= 500,
        'Escribí el motivo de la revisión en hasta 500 caracteres.',
    );
    exigir(
        is_bool($ocultar) && (!$ocultar || ($datos['confirmar'] ?? false) === true),
        'Confirmá que querés ocultar el contenido.',
    );
    exigir(!$ocultar || $estado !== 'descartado', 'No se puede ocultar contenido al descartar un reporte.');
    $pdo->beginTransaction();
    try {
        $r = consulta('SELECT tipo,destino,estado FROM Reporte WHERE id=? FOR UPDATE', [$id])->fetch(
            PDO::FETCH_ASSOC,
        );
        exigir((bool) $r, 'Reporte no encontrado.', 404);
        $ultima = (int) consulta(
            'SELECT id FROM RevisionReporte WHERE id_reporte=? ORDER BY id DESC LIMIT 1 FOR UPDATE',
            [$id],
        )->fetchColumn();
        exigir(
            $ultima === $revision,
            'Otra persona actualizó este reporte. Volvé a abrirlo antes de guardar.',
            409,
        );
        if ($ocultar) {
            $sql = match ($r['tipo']) {
                'evento' => "UPDATE Evento SET estado='Pendiente' WHERE id_evento=? AND estado='Aprobado'",
                'foto' => 'UPDATE FotoEvento SET visible=0 WHERE id=? AND visible=1',
                'comentario' => 'UPDATE Comentario SET visible=0 WHERE id=? AND visible=1',
                default => null,
            };
            exigir($sql !== null, 'Este contenido no se puede ocultar.');
            exigir(
                consulta($sql, [$r['destino']])->rowCount() === 1,
                'El contenido ya no está visible. Volvé a abrir el reporte.',
                409,
            );
        }
        consulta('UPDATE Reporte SET estado=? WHERE id=?', [$estado, $id]);
        consulta(
            'INSERT INTO RevisionReporte(id_reporte,id_admin,administrador,anterior,estado,motivo,ocultado)
            VALUES(?,?,?,?,?,?,?)',
            [$id, usuarioActual(), $_SESSION['username'], $r['estado'], $estado, $motivo, (int) $ocultar],
        );
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}
