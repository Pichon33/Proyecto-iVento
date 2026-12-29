<?php
// Las cuatro preferencias generales del perfil siguen aplicándose a sus subtipos.
const CLASES_AVISO = [
    'seguridad',
    'entrada',
    'comentarios',
    'seguidores',
    'colaboracion',
    'cambios',
    'horario',
    'cancelacion',
    'recordatorios',
    'social',
];

function totalSinLeer(int $uid): int
{
    return (int) consulta(
        'SELECT COUNT(*) FROM Notificacion WHERE id_usuario=? AND eliminada IS NULL AND archivada=0 AND leida=0',
        [$uid],
    )->fetchColumn();
}

function preferenciasAvisos(int $uid): array
{
    $p = consulta(
        'SELECT comentarios,recordatorios,cambios,social,silenciados FROM PerfilExtra WHERE id_usuario=?',
        [$uid],
    )->fetch(PDO::FETCH_ASSOC) ?: [
        'comentarios' => 1,
        'recordatorios' => 1,
        'cambios' => 1,
        'social' => 1,
        'silenciados' => '',
    ];
    $p['silenciados'] = array_values(array_intersect(CLASES_AVISO, explode(',', $p['silenciados'])));
    return $p;
}

function guardarPreferenciasAvisos(int $uid, array $datos): void
{
    $lista = $datos['silenciados'] ?? null;
    exigir(is_array($lista) && count($lista) <= count(CLASES_AVISO), 'Tipos de aviso no válidos.');
    foreach ($lista as $clave) {
        exigir(in_array($clave, CLASES_AVISO, true), 'Tipo de aviso no válido.');
    }
    $valores = [$uid, implode(',', array_unique($lista))];
    foreach (['comentarios', 'recordatorios', 'cambios', 'social'] as $tipo) {
        exigir(isset($datos[$tipo]), 'Faltan preferencias.');
        $valores[] = (int) (bool) $datos[$tipo];
    }
    consulta(
        'INSERT INTO PerfilExtra(id_usuario,silenciados,comentarios,recordatorios,cambios,social) VALUES(?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE silenciados=VALUES(silenciados),comentarios=VALUES(comentarios),recordatorios=VALUES(recordatorios),cambios=VALUES(cambios),social=VALUES(social)',
        $valores,
    );
}

function cambiarAviso(int $uid, int $id, string $accion): void
{
    if ($accion === 'leer' && !$id) {
        consulta(
            'UPDATE Notificacion SET leida=1 WHERE id_usuario=? AND eliminada IS NULL AND archivada=0 AND leida=0',
            [$uid],
        );
        return;
    }
    $cambios = [
        'leer' => 'leida=1',
        'no-leer' => 'leida=0',
        'archivar' => 'archivada=1',
        'recuperar' => 'archivada=0',
        'eliminar' => 'eliminada=NOW()',
        'deshacer' => 'eliminada=NULL',
    ];
    exigir($id > 0 && isset($cambios[$accion]), 'Acción no válida.');
    $estado =
        $accion === 'deshacer' ? 'eliminada>=DATE_SUB(NOW(), INTERVAL 1 MINUTE)' : 'eliminada IS NULL';
    consulta("UPDATE Notificacion SET {$cambios[$accion]} WHERE id=? AND id_usuario=? AND $estado", [
        $id,
        $uid,
    ]);
}

function bandejaAvisos(int $uid, array $args): array
{
    exigir($uid > 0, 'Ingresá para ver tus avisos.', 401);
    recordatorios();
    $modo = $args['modo'] ?? '';
    if ($modo === 'contador') {
        return ['avisos' => totalSinLeer($uid)];
    }
    $breve = $modo === 'campana';
    $vista = $breve ? 'todas' : $args['vista'] ?? 'todas';
    $hoy = date('Y-m-d');
    // El tipo de los avisos históricos era más amplio. Nunca inferir un id desde el texto.
    $clase = "CASE WHEN n.clase<>'' THEN n.clase
        WHEN n.tipo='cambios' AND n.texto LIKE 'Tu entrada está disponible:%' THEN 'entrada'
        WHEN n.tipo='cambios' AND n.texto LIKE 'El evento fue cancelado:%' THEN 'cancelacion'
        WHEN n.tipo='cambios' AND n.texto LIKE 'Cambio de fecha u horario en %' THEN 'horario'
        WHEN n.tipo='social' AND n.texto LIKE '% comenzó a seguirte.' THEN 'seguidores'
        WHEN n.tipo='social' AND n.texto LIKE 'Ahora colaborás en %' THEN 'colaboracion'
        ELSE n.tipo END";
    $filtros = [
        'todas' => '1=1',
        'nuevas' => 'n.leida=0',
        'hoy' => "n.fecha>='$hoy'",
        'eventos' => "n.tipo='cambios' AND ($clase)<>'entrada'",
        'entradas' => "($clase)='entrada'",
        'seguridad' => "n.tipo='seguridad'",
        'comunidad' => "n.tipo IN ('comentarios','social')",
        'recordatorios' => "n.tipo='recordatorios'",
        'archivo' => 'n.archivada=1',
    ];
    exigir(is_string($vista) && isset($filtros[$vista]), 'Filtro no válido.');
    $datos = ['hoy' => $hoy, 'ahora' => time()];
    if ($breve) {
        $datos['avisos'] = totalSinLeer($uid);
        $datos['csrf'] = $_SESSION['csrf'];
    } else {
        $sumas = [];
        foreach ($filtros as $nombre => $condicion) {
            $extra = $nombre === 'archivo' ? '' : 'n.archivada=0 AND ';
            $sumas[] = "COUNT(CASE WHEN $extra($condicion) THEN 1 END) AS $nombre";
        }
        $resumen = consulta(
            'SELECT ' .
                implode(',', $sumas) .
                ' FROM Notificacion n WHERE n.id_usuario=? AND n.eliminada IS NULL',
            [$uid],
        )->fetch(PDO::FETCH_ASSOC);
        $datos['totales'] = array_map('intval', $resumen);
        $datos['avisos'] = $datos['totales']['nuevas'];
        $datos['preferencias'] = preferenciasAvisos($uid);
        $datos['invitacionesEquipo'] = invitacionesEquipo($uid);
    }
    $where = 'n.id_usuario=? AND n.eliminada IS NULL AND n.archivada=? AND (' . $filtros[$vista] . ')';
    $valores = [$uid, (int) ($vista === 'archivo')];
    $q = texto($args['q'] ?? '', 100);
    if ($q !== '') {
        $where .= ' AND LOCATE(?,n.texto)>0';
        $valores[] = $q;
    }
    if (!empty($args['antes'])) {
        $cursor = consulta('SELECT fecha,id FROM Notificacion WHERE id=? AND id_usuario=?', [
            entero($args['antes'], 'Referencia no válida.'),
            $uid,
        ])->fetch(PDO::FETCH_ASSOC);
        exigir((bool) $cursor, 'No encontramos el aviso de referencia.');
        $where .= ' AND (n.fecha<? OR (n.fecha=? AND n.id<?))';
        array_push($valores, $cursor['fecha'], $cursor['fecha'], $cursor['id']);
    }
    $limite = $breve ? 5 : entero($args['cantidad'] ?? 20, 'Cantidad no válida.', 1, 100);
    $sql =
        "SELECT (n.clase='colaboracion' AND n.clave LIKE 'equipo-%') invitacion_equipo,n.id,n.tipo,n.texto,n.leida,n.archivada,n.fecha,n.id_evento,n.comentario,n.actor,($clase) clase,
        UNIX_TIMESTAMP(n.fecha) instante,e.imagen,p.avatar,c.id comentario_visible,
        (t.id IS NOT NULL AND t.usada IS NULL AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0
            AND TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))>=NOW()) qr_disponible,
        (e.id_evento IS NOT NULL AND (" .
        condicionEventosVisibles() .
        ")) visible,
        (u.id_usuario IS NOT NULL AND NOT EXISTS(SELECT 1 FROM RelacionUsuario b WHERE b.tipo='bloquear' AND
          ((b.origen=n.id_usuario AND b.destino=n.actor) OR (b.origen=n.actor AND b.destino=n.id_usuario)))) perfil_visible
        FROM Notificacion n LEFT JOIN Evento e ON e.id_evento=n.id_evento
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento
        LEFT JOIN Entrada t ON t.id_evento=n.id_evento AND t.id_usuario=n.id_usuario
        LEFT JOIN Usuario u ON u.id_usuario=n.actor LEFT JOIN PerfilUsuario p ON p.id_usuario=n.actor
        LEFT JOIN Comentario c ON c.id=n.comentario AND c.id_evento=n.id_evento AND c.id_usuario=n.actor AND c.visible=1
        WHERE $where ORDER BY n.fecha DESC,n.id DESC LIMIT " .
        ($limite + 1);
    $filas = consulta($sql, $valores)->fetchAll(PDO::FETCH_ASSOC);
    $datos['mas'] = count($filas) > $limite;
    if ($datos['mas']) {
        array_pop($filas);
    }
    foreach ($filas as &$n) {
        if (($n['id_evento'] && !$n['visible']) || ($n['actor'] && !$n['perfil_visible'])) {
            $n['texto'] = 'Esta actividad ya no está disponible.';
            $n['actor'] = $n['avatar'] = $n['id_evento'] = $n['imagen'] = $n['comentario_visible'] = null;
            $n['clase'] = 'inaccesible';
            $n['qr_disponible'] = 0;
        }
        if (!$n['perfil_visible']) {
            $n['avatar'] = null;
        }
        $n['comentario'] = $n['comentario_visible'];
        unset($n['comentario_visible'], $n['perfil_visible'], $n['visible']);
    }
    $datos['notificaciones'] = $filas;
    return $datos;
}
