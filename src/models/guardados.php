<?php
// Las listas y los corazones son independientes. Una misma tarjeta puede aparecer en ambos.
function datosGuardados(int $uid, int $id): array
{
    exigir($uid > 0, 'Ingresá para ver tus listas.', 401);
    $listas = consulta(
        "SELECT l.*,s.icono,s.color FROM ListaEvento l LEFT JOIN ListaEstilo s ON s.id_lista=l.id
        WHERE l.id_usuario=? ORDER BY l.id DESC",
        [$uid],
    )->fetchAll(PDO::FETCH_ASSOC);
    $listas = array_column($listas, null, 'id');
    exigir(!$id || isset($listas[$id]), 'Lista no encontrada.', 404);
    $filas = listarEventos(
        ' AND (EXISTS(SELECT 1 FROM EventoFavorito f WHERE f.id_evento=e.id_evento AND f.id_usuario=?)
        OR EXISTS(SELECT 1 FROM ListaItem i JOIN ListaEvento l ON l.id=i.id_lista WHERE l.id_usuario=? AND i.id_evento=e.id_evento))',
        [$uid, $uid],
    );
    $eventos = array_column($filas, null, 'id_evento');
    $items = consulta(
        'SELECT i.* FROM ListaItem i JOIN ListaEvento l ON l.id=i.id_lista WHERE l.id_usuario=?',
        [$uid],
    );
    $indices = [];
    foreach ($items as $item) {
        $evento = (int) $item['id_evento'];
        if (isset($eventos[$evento])) {
            $indices[$item['id_lista']][] = $evento;
        }
    }
    foreach ($listas as $clave => &$lista) {
        $lista['ids'] = $indices[$clave] ?? [];
        $lista['cantidad'] = count($lista['ids']);
    }
    unset($lista);
    $avisos = consulta('SELECT id_evento,horas FROM AvisoGuardado WHERE id_usuario=?', [$uid])->fetchAll(
        PDO::FETCH_KEY_PAIR,
    );
    $resultado = [
        'listas' => array_values($listas),
        'favoritos' => [],
        'otros' => [],
        'ahora' => date('Y-m-d H:i:s'),
        'avisosActivos' =>
            (string) consulta('SELECT recordatorios FROM PerfilExtra WHERE id_usuario=?', [
                $uid,
            ])->fetchColumn() != '0',
    ];
    foreach ($eventos as $clave => $evento) {
        $evento['recordatorio'] = (int) ($avisos[$clave] ?? 0);
        $resultado[$evento['favorito'] ? 'favoritos' : 'otros'][] = $evento;
    }
    if ($id) {
        $resultado['eventos'] = array_values(
            array_intersect_key($eventos, array_flip($listas[$id]['ids'])),
        );
    }
    return $resultado;
}

function validarListaPropia(int $id, int $uid): void
{
    exigir(
        (bool) consulta('SELECT 1 FROM ListaEvento WHERE id=? AND id_usuario=? FOR UPDATE', [
            $id,
            $uid,
        ])->fetchColumn(),
        'Esta lista no te pertenece.',
        403,
    );
}

function compartirLista(int $uid, int $id, bool $publica): void
{
    validarListaPropia($id, $uid);
    if ($publica) {
        consulta('UPDATE ListaEvento SET publica=1 WHERE id=? AND id_usuario=?', [$id, $uid]);
    } else {
        // Al volver a compartir, el enlace anterior debe seguir revocado.
        consulta('UPDATE ListaEvento SET publica=0,token=? WHERE id=? AND id_usuario=?', [
            bin2hex(random_bytes(24)),
            $id,
            $uid,
        ]);
    }
}

function leerListaCompartida(string $token): array
{
    exigir((bool) preg_match('/^[a-f0-9]{48}$/D', $token), 'Esta lista no está compartida.', 404);
    $lista = consulta(
        'SELECT l.id,l.nombre,s.icono,s.color FROM ListaEvento l LEFT JOIN ListaEstilo s ON s.id_lista=l.id
        WHERE l.token=? AND l.publica=1',
        [$token],
    )->fetch(PDO::FETCH_ASSOC);
    exigir((bool) $lista, 'Esta lista no está compartida.', 404);
    $eventos = listarEventos(
        " AND e.estado='Aprobado' AND COALESCE(x.visibilidad,'publico')='publico'
        AND e.id_evento IN(SELECT id_evento FROM ListaItem WHERE id_lista=?)",
        [$lista['id']],
    );
    foreach ($eventos as &$evento) {
        unset($evento['codigo']);
    }
    return ['lista' => $lista, 'eventos' => $eventos];
}

function guardarLista(int $uid, int $id, array $datos): int
{
    global $pdo;
    $nombre = texto($datos['nombre'] ?? '', 100);
    exigir($nombre !== '', 'Ingresá un nombre para la lista.');
    $icono = $datos['icono'] ?? 'corazon';
    $color = $datos['color'] ?? 'violeta';
    validarEstilo($icono, $color);
    if ($id) {
        validarListaPropia($id, $uid);
        consulta('UPDATE ListaEvento SET nombre=? WHERE id=?', [$nombre, $id]);
    } else {
        consulta('INSERT INTO ListaEvento(id_usuario,nombre,token) VALUES(?,?,?)', [
            $uid,
            $nombre,
            bin2hex(random_bytes(24)),
        ]);
        $id = (int) $pdo->lastInsertId();
    }
    consulta(
        'INSERT INTO ListaEstilo(id_lista,icono,color) VALUES(?,?,?) ON DUPLICATE KEY UPDATE icono=VALUES(icono),color=VALUES(color)',
        [$id, $icono, $color],
    );
    return $id;
}

function agregarALaLista(int $uid, int $lista, $ids): void
{
    validarListaPropia($lista, $uid);
    exigir(is_array($ids) && count($ids) > 0 && count($ids) <= 100, 'Elegí entre 1 y 100 eventos.');
    $ids = array_unique(array_map(fn($id) => entero($id, 'El evento no es válido.'), $ids));
    $marcas = implode(',', array_fill(0, count($ids), '?'));
    $visibles = consulta(
        "SELECT e.id_evento FROM Evento e LEFT JOIN EventoExtra x ON e.id_evento=x.id_evento
        WHERE e.id_evento IN ($marcas) AND " . condicionEventosVisibles(),
        array_values($ids),
    )->fetchAll(PDO::FETCH_COLUMN);
    exigir(count($visibles) === count($ids), 'Algún evento ya no está disponible.', 404);
    foreach ($visibles as $evento) {
        consulta('INSERT IGNORE INTO ListaItem(id_lista,id_evento) VALUES(?,?)', [$lista, $evento]);
    }
}

function guardarAviso(int $uid, array $evento, $valor): void
{
    $horas = entero($valor, 'El plazo no es válido.', 0);
    exigir(in_array($horas, [0, 2, 24, 168], true), 'Elegí un plazo válido.');
    $id = $evento['id_evento'];
    if (!$horas) {
        consulta('DELETE FROM AvisoGuardado WHERE id_usuario=? AND id_evento=?', [$uid, $id]);
        return;
    }
    exigir(
        !$evento['cancelado'] &&
            $evento['estado'] === 'Aprobado' &&
            strtotime($evento['fecha'] . ' ' . $evento['hora']) > time(),
        'Solo podés activar avisos para eventos próximos.',
    );
    consulta('INSERT IGNORE INTO EventoFavorito(id_usuario,id_evento) VALUES(?,?)', [$uid, $id]);
    consulta(
        'INSERT INTO AvisoGuardado(id_usuario,id_evento,horas) VALUES(?,?,?) ON DUPLICATE KEY UPDATE horas=VALUES(horas)',
        [$uid, $id, $horas],
    );
}
