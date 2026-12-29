<?php
// Ausencia de fila = valores iniciales, también para las cuentas anteriores.
const PRIVACIDAD_INICIAL = [
    'ciudad' => false,
    'intereses' => true,
    'insignias' => true,
    'puntos' => true,
    'fotos' => true,
    'asistencias' => false,
    'ranking' => true,
    'seguidores' => true,
];

function privacidadPerfil(int $persona): array
{
    $fila = consulta('SELECT * FROM PrivacidadPerfil WHERE id_usuario=?', [$persona])->fetch(
        PDO::FETCH_ASSOC,
    );
    if (!$fila) {
        return PRIVACIDAD_INICIAL;
    }
    return array_map('boolval', array_intersect_key($fila, PRIVACIDAD_INICIAL));
}

function guardarPrivacidad(int $uid, array $datos): void
{
    $valores = [$uid];
    foreach (PRIVACIDAD_INICIAL as $clave => $inicial) {
        exigir(is_bool($datos[$clave] ?? null), 'Revisá las opciones de privacidad.');
        $valores[] = (int) $datos[$clave];
    }
    consulta(
        'INSERT INTO PrivacidadPerfil(id_usuario,ciudad,intereses,insignias,puntos,fotos,asistencias,ranking,seguidores)
        VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE ciudad=VALUES(ciudad),intereses=VALUES(intereses),
        insignias=VALUES(insignias),puntos=VALUES(puntos),fotos=VALUES(fotos),asistencias=VALUES(asistencias),
        ranking=VALUES(ranking),seguidores=VALUES(seguidores)',
        $valores,
    );
}

// No incluir el progreso de insignias ni el desglose de puntos en la respuesta pública.
function logrosPublicos(array $logros, array $privacidad): array
{
    $publicos = [];
    if ($privacidad['puntos']) {
        $publicos['puntos'] = $logros['puntos'];
        $publicos['nivel'] = $logros['nivel'];
    }
    if ($privacidad['asistencias']) {
        $publicos['asistencias'] = $logros['asistencias'];
    }
    if ($privacidad['insignias']) {
        $publicos['insignias'] = $logros['insignias'];
    }
    return $publicos;
}

function eventosPublicosPerfil(int $persona, bool $vistaPrevia): array
{
    $eventos = listarEventos(
        " AND e.id_usuario=? AND e.estado='Aprobado' AND COALESCE(x.visibilidad,'publico')='publico'",
        [$persona],
    );
    // Las tarjetas no necesitan datos de gestión ni actividad de la cuenta que previsualiza.
    $campos = array_flip([
        'id_evento',
        'titulo',
        'categoria',
        'ciudad',
        'ciudad_tarjeta',
        'nombre_lugar',
        'fecha',
        'hora',
        'precio_uyu',
        'imagen',
        'tipo_publicacion',
        'estado',
        'cancelado',
        'pasado',
        'asistentes',
        'valoracion',
    ]);
    foreach ($eventos as $i => $e) {
        $eventos[$i] = array_intersect_key($e, $campos) + ['favorito' => !$vistaPrevia && $e['favorito']];
    }
    return $eventos;
}

function perfilPublico(array $p, array $privacidad, bool $vistaPrevia): array
{
    $persona = (int) $p['id_usuario'];
    $p['propio'] = false;
    $p['siguiendo'] = !$vistaPrevia && $p['siguiendo'];
    $p['permiteSeguir'] = $privacidad['seguidores'];
    if (!$privacidad['ciudad']) {
        unset($p['ubicacion']);
    }
    if (!$privacidad['intereses']) {
        unset($p['intereses']);
    }
    $respuesta = [
        'perfil' => $p,
        'vistaPrevia' => $vistaPrevia,
        'logros' => logrosPublicos(puntosUsuario($persona), $privacidad),
        'eventos' => eventosPublicosPerfil($persona, $vistaPrevia),
    ];
    if ($privacidad['fotos']) {
        $respuesta['fotosDisponibles'] = (int) consulta(
            'SELECT COUNT(*)' . origenActividadPerfil($persona, 'fotos', true),
            [$persona],
        )->fetchColumn();
    }
    return $respuesta;
}

// Reglas compartidas por la galería del evento y la descarga de cada foto.
function condicionFotosVisibles(): string
{
    $uid = usuarioActual();
    return "f.visible=1 AND (f.id_usuario=$uid OR (
        NOT EXISTS(SELECT 1 FROM PrivacidadPerfil pp WHERE pp.id_usuario=f.id_usuario AND pp.fotos=0)
        AND NOT EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.tipo='bloquear'
            AND ((r.origen=$uid AND r.destino=f.id_usuario) OR (r.destino=$uid AND r.origen=f.id_usuario)))))";
}

function servirFotoEvento(int $id): void
{
    $foto = consulta(
        'SELECT f.imagen,f.id_evento FROM FotoEvento f WHERE f.id=? AND ' . condicionFotosVisibles(),
        [$id],
    )->fetch(PDO::FETCH_ASSOC);
    exigir((bool) $foto, 'Foto no disponible.', 404);
    obtenerEvento((int) $foto['id_evento']);
    servirArchivoFoto($foto['imagen']);
}

function servirArchivoFoto(string $ruta): void
{
    exigir(
        (bool) preg_match('~^public/img/eventos/(?:foto-)?[a-f0-9]{32}\.(jpg|png|webp)$~D', $ruta, $partes),
        'Foto no disponible.',
        404,
    );
    $archivo = dirname(__DIR__, 2) . '/' . $ruta;
    exigir(is_file($archivo), 'Foto no disponible.', 404);
    session_write_close();
    header('X-Content-Type-Options: nosniff');
    header('Content-Type: image/' . ($partes[1] === 'jpg' ? 'jpeg' : $partes[1]));
    readfile($archivo);
}
