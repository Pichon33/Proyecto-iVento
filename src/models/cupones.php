<?php

function estadoCupon(array $c, string $ahora): string
{
    if ($c['vence'] && $c['vence'] <= $ahora) {
        return 'Vencido';
    }
    if ($c['max_usos'] !== null && $c['usos'] >= $c['max_usos']) {
        return 'Agotado';
    }
    return $c['pausado'] ? 'Pausado' : 'Activo';
}

function cuponesEvento(int $id, string $ahora): array
{
    $filas = consulta(
        'SELECT c.id,c.codigo,c.descuento,c.max_usos,c.usos,c.vence,c.pausado,
        COUNT(h.id) registrados,COALESCE(SUM(h.precio_original-h.importe),0) ahorro
        FROM Cupon c LEFT JOIN CanjeCupon h ON h.id_cupon=c.id WHERE c.id_evento=?
        GROUP BY c.id,c.codigo,c.descuento,c.max_usos,c.usos,c.vence,c.pausado
        ORDER BY c.usos DESC,c.codigo',
        [$id],
    )->fetchAll(PDO::FETCH_ASSOC);
    foreach ($filas as &$c) {
        $c['pausado'] = (bool) $c['pausado'];
        $c['estado'] = estadoCupon($c, $ahora);
        $c['utilizacion'] = $c['max_usos'] === null ? null : round((100 * $c['usos']) / $c['max_usos'], 1);
    }
    return $filas;
}

function gestionarCupon(int $id, string $accion, array $datos): void
{
    global $pdo;
    eventoGestionable($id, 'cupones');
    $editar = $accion !== 'cupon';
    if ($editar) {
        $cid = entero($datos['id_cupon'] ?? null, 'Elegí un cupón.');
        $pdo->beginTransaction();
        $actual = consulta('SELECT * FROM Cupon WHERE id_evento=? AND id=? FOR UPDATE', [$id, $cid])->fetch(
            PDO::FETCH_ASSOC,
        );
        exigir((bool) $actual, 'No encontramos el cupón en este evento.', 404);
        if ($accion === 'pausar-cupon') {
            exigir(is_bool($datos['pausado'] ?? null), 'Indicá si querés pausar el cupón.');
            consulta('UPDATE Cupon SET pausado=? WHERE id=? AND id_evento=?', [
                (int) $datos['pausado'],
                $cid,
                $id,
            ]);
            actividadEquipo(
                $id,
                $accion,
                ($datos['pausado'] ? 'pausó' : 'reactivó') . ' el cupón ' . $actual['codigo'],
            );
            $pdo->commit();
            return;
        }
    }
    $codigo = strtoupper(texto($datos['codigo'] ?? '', 31));
    exigir(
        preg_match('/^[A-Z0-9_-]{2,30}$/D', $codigo) === 1,
        'Usá entre 2 y 30 letras, números, guiones o guiones bajos.',
    );
    $descuento = entero($datos['descuento'] ?? null, 'Elegí un descuento entero entre 1 y 100.', 1, 100);
    $max =
        ($datos['max_usos'] ?? '') === ''
            ? null
            : entero($datos['max_usos'], 'La cantidad de usos debe ser un entero positivo.', 1, 2147483647);
    exigir(
        !$editar || $max === null || $max >= $actual['usos'],
        'El límite no puede ser menor a los usos ya registrados.',
    );
    $vence = texto($datos['vence'] ?? '', 20);
    $fecha = $vence === '' ? null : DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $vence);
    exigir(
        $vence === '' ||
            ($fecha && $fecha->format('Y-m-d\TH:i') === $vence && $fecha->getTimestamp() > time()),
        'Elegí un vencimiento futuro en hora de Uruguay.',
    );
    $valores = [$codigo, $descuento, $max, $fecha?->format('Y-m-d H:i:s'), $id];
    if (!$editar) {
        $pdo->beginTransaction();
    }
    try {
        if ($editar) {
            consulta(
                'UPDATE Cupon SET codigo=?,descuento=?,max_usos=?,vence=? WHERE id_evento=? AND id=?',
                [...$valores, $cid],
            );
        } else {
            consulta(
                'INSERT INTO Cupon(codigo,descuento,max_usos,vence,id_evento) VALUES(?,?,?,?,?)',
                $valores,
            );
        }
        actividadEquipo($id, $accion, ($editar ? 'editó' : 'creó') . ' el cupón ' . $codigo);
        $pdo->commit();
    } catch (PDOException $error) {
        if (($error->errorInfo[1] ?? 0) === 1062) {
            throw new RuntimeException('Ese código ya existe en este evento.', 409);
        }
        throw $error;
    }
}

// Dentro de la transacción de emisión. Conservar el precio y descuento de cada canje.
function canjearCupon(int $id, string $codigo, float $precio): float
{
    exigir($precio > 0, 'Esta entrada es gratuita. Quitá el cupón para continuar.');
    $c = consulta('SELECT * FROM Cupon WHERE id_evento=? AND codigo=? FOR UPDATE', [$id, $codigo])->fetch(
        PDO::FETCH_ASSOC,
    );
    exigir(
        $c && estadoCupon($c, date('Y-m-d H:i:s')) === 'Activo',
        'El cupón no es válido, está pausado, venció o se agotó.',
    );
    $importe = round(($precio * (100 - $c['descuento'])) / 100, 2);
    consulta('UPDATE Cupon SET usos=usos+1 WHERE id=?', [$c['id']]);
    consulta(
        'INSERT INTO CanjeCupon(id_cupon,codigo,descuento,precio_original,importe) VALUES(?,?,?,?,?)',
        [$c['id'], $c['codigo'], $c['descuento'], $precio, $importe],
    );
    return $importe;
}
