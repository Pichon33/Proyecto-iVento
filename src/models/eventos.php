<?php
// Consultas compartidas por las páginas y la API. PHP + PDO, sin otro framework.
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}
global $pdo;
require_once dirname(__DIR__, 2) . '/includes/config.php';
require_once __DIR__ . '/privacidad.php';
require_once __DIR__ . '/equipo.php';
date_default_timezone_set('America/Montevideo');
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));

function consulta(string $sql, array $valores = []): PDOStatement
{
    global $pdo;
    $consulta = $pdo->prepare($sql);
    $consulta->execute($valores);
    return $consulta;
}
function usuarioActual(): int
{
    return (int) ($_SESSION['user_id'] ?? 0);
}
function esAdmin(): bool
{
    return usuarioActual() &&
        consulta('SELECT rol FROM Usuario WHERE id_usuario=?', [usuarioActual()])->fetchColumn() ===
            'Administrador';
}
function exigir(bool $condicion, string $mensaje, int $codigo = 400): void
{
    if (!$condicion) {
        throw new RuntimeException($mensaje, $codigo);
    }
}
function texto($valor, int $maximo = 1000): string
{
    exigir(is_scalar($valor) || $valor === null, 'El texto no es válido.');
    return mb_substr(trim((string) $valor), 0, $maximo);
}
function entero($valor, string $mensaje, int $minimo = 1, int $maximo = PHP_INT_MAX): int
{
    // No convertir arrays, booleanos, decimales ni texto parcial en identificadores o cantidades.
    exigir(is_int($valor) || is_string($valor), $mensaje);
    $numero = filter_var($valor, FILTER_VALIDATE_INT);
    exigir($numero !== false && $numero >= $minimo && $numero <= $maximo, $mensaje);
    return $numero;
}
function h($valor): string
{
    return htmlspecialchars((string) $valor, ENT_QUOTES, 'UTF-8');
}
function bloqueado(int $otro): bool
{
    return (bool) consulta(
        "SELECT 1 FROM RelacionUsuario WHERE tipo='bloquear' AND ((origen=? AND destino=?) OR (origen=? AND destino=?))",
        [usuarioActual(), $otro, $otro, usuarioActual()],
    )->fetchColumn();
}
function puedeGestionar(array $evento): bool
{
    if (array_key_exists('gestionar', $evento)) {
        return (bool) $evento['gestionar'];
    }
    return usuarioActual() &&
        (esAdmin() ||
            (int) $evento['id_usuario'] === usuarioActual() ||
            consulta("SELECT 1 FROM Colaborador WHERE id_evento=? AND id_usuario=? AND estado='activo'", [
                $evento['id_evento'],
                usuarioActual(),
            ])->fetchColumn());
}
function eventoVisible(array $evento): bool
{
    if (puedeGestionar($evento)) {
        return true;
    }
    if ($evento['estado'] !== 'Aprobado' || bloqueado((int) $evento['id_usuario'])) {
        return false;
    }
    return $evento['visibilidad'] === 'publico' ||
        (usuarioActual() &&
            consulta('SELECT 1 FROM Invitacion WHERE id_evento=? AND id_usuario=?', [
                $evento['id_evento'],
                usuarioActual(),
            ])->fetchColumn());
}
function sqlEventos(): string
{
    $uid = usuarioActual();
    $admin = $uid && ($_SESSION['rol'] ?? '') === 'Administrador' ? 1 : 0;
    return "SELECT e.*, c.nombre categoria, u.nombre_lugar, u.direccion,
        ($admin=1 OR e.id_usuario=$uid OR EXISTS(SELECT 1 FROM Colaborador co WHERE co.id_evento=e.id_evento AND co.id_usuario=$uid AND co.estado='activo')) gestionar,
        EXISTS(SELECT 1 FROM EventoFavorito fa WHERE fa.id_evento=e.id_evento AND fa.id_usuario=$uid) favorito,
        COALESCE((SELECT pa.estado FROM Participacion pa WHERE pa.id_evento=e.id_evento AND pa.id_usuario=$uid),'') participacion,
        EXISTS(SELECT 1 FROM Asistencia asi WHERE asi.id_evento=e.id_evento AND asi.id_usuario=$uid) asistencia,
        COALESCE((SELECT va.estrellas FROM Valoracion va WHERE va.id_evento=e.id_evento AND va.id_usuario=$uid),0) mi_valoracion,
        COALESCE(e.latitud,u.latitud) lat, COALESCE(e.longitud,u.longitud) lng,
        a.username organizador, p.avatar, r.puntos recorrido,
        COALESCE(x.visibilidad,'publico') visibilidad, x.cupo, COALESCE(x.radio_m,500) radio_m,
        COALESCE(x.cancelado,0) cancelado, COALESCE(x.recurrencia,'ninguna') recurrencia, x.codigo, COALESCE(x.ciudad,'') ciudad,
        (SELECT COUNT(*) FROM Participacion t WHERE t.id_evento=e.id_evento AND t.estado='voy') asistentes,
        (SELECT AVG(v.estrellas) FROM Valoracion v WHERE v.id_evento=e.id_evento) valoracion,
        (SELECT COUNT(*) FROM Valoracion v WHERE v.id_evento=e.id_evento) valoraciones
        FROM Evento e JOIN Categoria c ON c.id_categoria=e.id_categoria
        JOIN Ubicacion u ON u.id_ubicacion=e.id_ubicacion JOIN Usuario a ON a.id_usuario=e.id_usuario
        LEFT JOIN PerfilUsuario p ON p.id_usuario=e.id_usuario LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento
        LEFT JOIN Recorrido r ON r.id_evento=e.id_evento";
}
function obtenerEvento(int $id): array
{
    $evento = consulta(sqlEventos() . ' WHERE e.id_evento=?', [$id])->fetch(PDO::FETCH_ASSOC);
    exigir($evento && eventoVisible($evento), 'El evento no está disponible.', 404);
    return $evento;
}
function eventoGestionable(int $id, string $permiso): array
{
    exigir(usuarioActual() > 0, 'Ingresá para gestionar este evento.', 401);
    $e = obtenerEvento($id);
    $e['permisos'] = permisosEvento($e);
    exigir(in_array($permiso, $e['permisos'], true), 'No tenés permiso para esta herramienta.', 403);
    return $e;
}

function fichaGestionEvento(array $e): array
{
    $evento = array_intersect_key(
        $e,
        array_flip([
            'id_evento',
            'titulo',
            'imagen',
            'categoria',
            'nombre_lugar',
            'fecha',
            'hora',
            'estado',
            'ciudad',
            'cupo',
            'cancelado',
        ]),
    );
    $evento['permisos'] = $e['permisos'] ?? [];
    $evento['cancelado'] = (bool) $e['cancelado'];
    $evento['pasado'] = fechaFin($e) < time();
    if (trim($evento['ciudad']) === '') {
        $evento['ciudad'] = ciudadTarjetaAnterior($e);
    }
    $evento['imagen'] = portadaDisponible($evento['imagen'] ?? '');
    return $evento;
}

function fechaFin(array $e): int
{
    return strtotime(($e['fecha_fin'] ?: $e['fecha']) . ' ' . ($e['hora_fin'] ?: '23:59:59'));
}
// Solo para mostrar publicaciones antiguas. No modificar la ciudad del editor.
function ciudadTarjetaAnterior(array $e): string
{
    $direccion = trim($e['direccion'] ?? '');
    if (isset(CIUDADES_PERFIL[$direccion])) {
        return $direccion;
    }
    if ($e['lat'] !== null && $e['lng'] !== null) {
        foreach (CIUDADES_PERFIL as $ciudad => [$lat, $lng]) {
            if (distanciaMetros($lat, $lng, $e['lat'], $e['lng']) <= 1000) {
                return $ciudad . ' (aprox.)';
            }
        }
    }
    return '';
}
// Si falta una portada antigua, la interfaz usa la ilustración de la categoría.
function portadaDisponible(string $ruta): string
{
    if (str_starts_with($ruta, 'public/img/') && !is_file(dirname(__DIR__, 2) . '/' . $ruta)) {
        return '';
    }
    return $ruta;
}

function datosEvento(array $e): array
{
    $e['imagen'] = portadaDisponible($e['imagen'] ?? '');
    $id = (int) $e['id_evento'];
    $uid = usuarioActual();
    $e['id_evento'] = $id;
    $e['precio_uyu'] = (float) $e['precio_uyu'];
    $e['lat'] = $e['lat'] === null ? null : (float) $e['lat'];
    $e['lng'] = $e['lng'] === null ? null : (float) $e['lng'];
    if (trim($e['ciudad']) === '') {
        $e['ciudad_tarjeta'] = ciudadTarjetaAnterior($e);
    }
    $e['recorrido'] = json_decode($e['recorrido'] ?? '[]', true) ?: [];
    $e['pasado'] = fechaFin($e) < time();
    $e['gestionar'] = puedeGestionar($e);
    if (
        !$e['gestionar'] ||
        ((int) $e['id_usuario'] !== $uid && ($_SESSION['rol'] ?? '') !== 'Administrador')
    ) {
        unset($e['codigo']);
    }
    $e['favorito'] = (bool) $e['favorito'];
    $e['asistencia'] = (bool) $e['asistencia'];
    $e['mi_valoracion'] = (int) $e['mi_valoracion'];
    return $e;
}
function condicionEventosVisibles(?int $usuario = null): string
{
    $uid = $usuario ?? usuarioActual();
    $rol =
        $uid === usuarioActual()
            ? $_SESSION['rol'] ?? ''
            : consulta('SELECT rol FROM Usuario WHERE id_usuario=?', [$uid])->fetchColumn();
    if ($uid && $rol === 'Administrador') {
        return '1=1';
    }
    return "(e.id_usuario=$uid OR EXISTS(SELECT 1 FROM Colaborador co WHERE co.id_evento=e.id_evento AND co.id_usuario=$uid AND co.estado='activo')
        OR (e.estado='Aprobado' AND NOT EXISTS(SELECT 1 FROM RelacionUsuario bl WHERE bl.tipo='bloquear' AND
        ((bl.origen=$uid AND bl.destino=e.id_usuario) OR (bl.destino=$uid AND bl.origen=e.id_usuario)))
        AND (COALESCE(x.visibilidad,'publico')='publico' OR EXISTS(SELECT 1 FROM Invitacion inv WHERE inv.id_evento=e.id_evento AND inv.id_usuario=$uid))))";
}
function listarEventos(
    string $extra = '',
    array $parametros = [],
    int $limite = 0,
    int $desde = 0,
    string $orden = 'e.fecha,e.hora,e.id_evento',
): array {
    $sql = sqlEventos() . ' WHERE ' . condicionEventosVisibles() . $extra . ' ORDER BY ' . $orden;
    if ($limite > 0) {
        $sql .= ' LIMIT ' . min($limite, 100) . ' OFFSET ' . max(0, $desde);
    }
    return array_map('datosEvento', consulta($sql, $parametros)->fetchAll(PDO::FETCH_ASSOC));
}
function fechasCatalogo(string $fecha, DateTimeImmutable $hoy): array
{
    $dia = (int) $hoy->format('N');
    [$inicio, $fin] = match ($fecha) {
        'hoy' => [0, 0],
        'manana' => [1, 1],
        'semana' => [0, 6],
        'finde' => [max(0, 5 - $dia), 7 - $dia],
        default => throw new RuntimeException('Filtro de fecha no válido.', 400),
    };
    return [$hoy->modify("+$inicio days")->format('Y-m-d'), $hoy->modify("+$fin days")->format('Y-m-d')];
}
function distanciaCatalogoSql(float $lat, float $lng): string
{
    return "6371*ACOS(LEAST(1,GREATEST(-1,COS(RADIANS($lat))*COS(RADIANS(COALESCE(e.latitud,u.latitud)))*COS(RADIANS(COALESCE(e.longitud,u.longitud))-RADIANS($lng))+SIN(RADIANS($lat))*SIN(RADIANS(COALESCE(e.latitud,u.latitud))))))";
}

// Las publicaciones anteriores a EventoExtra se muestran como en ciudadTarjetaAnterior().
function ciudadCatalogoSql(): string
{
    $casos = [];
    foreach (CIUDADES_PERFIL as $nombre => [$lat, $lng]) {
        $casos[] =
            'WHEN ' .
            distanciaCatalogoSql($lat, $lng) .
            "<=1 THEN '" .
            str_replace("'", "''", $nombre) .
            "'";
    }
    $nombres = implode("','", array_map(fn($n) => str_replace("'", "''", $n), array_keys(CIUDADES_PERFIL)));
    // En instalaciones antiguas, la dirección y la ciudad usan intercalaciones distintas.
    // Unificarlas aquí permite comparar el resultado tanto en filtros como en recomendaciones.
    $ciudad = "CONVERT(TRIM(x.ciudad) USING utf8mb4) COLLATE utf8mb4_unicode_ci";
    $alternativas = implode(' ', $casos);
    return "COALESCE(NULLIF($ciudad, ''), CASE
        WHEN TRIM(u.direccion) IN ('$nombres') THEN TRIM(u.direccion)
        $alternativas ELSE '' END)";
}
function interesesCatalogo(): array
{
    if (!usuarioActual()) {
        return [];
    }
    $gustos = consulta('SELECT intereses FROM PerfilExtra WHERE id_usuario=?', [
        usuarioActual(),
    ])->fetchColumn();
    return array_values(array_filter(array_map('trim', explode(',', (string) $gustos)), 'strlen'));
}

function eventosRelacionados(array $e): array
{
    $intereses = interesesCatalogo();
    $ciudad = trim($e['ciudad']) ?: preg_replace('/ \(aprox\.\)$/u', '', $e['ciudad_tarjeta'] ?? '');
    $criterios = ['(e.id_categoria=?) * 4'];
    $valores = [$e['id_evento'], date('Y-m-d H:i:s'), $e['id_categoria']];
    if ($ciudad !== '') {
        $criterios[] = '(' . ciudadCatalogoSql() . '=?) * 2';
        $valores[] = $ciudad;
    }
    if ($intereses) {
        $criterios[] = '(c.nombre IN (' . implode(',', array_fill(0, count($intereses), '?')) . '))';
        array_push($valores, ...$intereses);
    }
    $condicion = " AND e.id_evento<>? AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0
        AND COALESCE(x.visibilidad,'publico')='publico'
        AND TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))>=?";
    $orden = '(' . implode(' + ', $criterios) . ') DESC,e.fecha,e.hora,e.id_evento';
    return listarEventos($condicion, $valores, 6, 0, $orden);
}

function detallePublicacion(array $evento): array
{
    $e = datosEvento($evento);
    $e['permisos'] = $e['gestionar'] ? permisosEvento($e) : [];
    $id = $e['id_evento'];
    $uid = usuarioActual();
    $organizador = (int) $e['id_usuario'];
    $inicio = strtotime($e['fecha'] . ' ' . $e['hora']);
    $activo = $e['estado'] === 'Aprobado' && !$e['cancelado'] && !$e['pasado'];
    $e['en_curso'] = $activo && time() >= $inicio;
    $e['puede_confirmar'] = $activo && time() >= $inicio - 3600 && $e['lat'] !== null && $e['lng'] !== null;
    $e['tiene_entrada'] =
        $uid &&
        (bool) consulta('SELECT 1 FROM Entrada WHERE id_evento=? AND id_usuario=?', [
            $id,
            $uid,
        ])->fetchColumn();
    $e['entradas_agotadas'] =
        $e['cupo'] &&
        (int) consulta('SELECT COUNT(*) FROM Entrada WHERE id_evento=?', [$id])->fetchColumn() >=
            (int) $e['cupo'];
    $e['siguiendo'] =
        $uid &&
        (bool) consulta("SELECT 1 FROM RelacionUsuario WHERE origen=? AND destino=? AND tipo='seguir'", [
            $uid,
            $organizador,
        ])->fetchColumn();
    $e['permite_seguir'] =
        $uid !== $organizador && !bloqueado($organizador) && privacidadPerfil($organizador)['seguidores'];
    return $e;
}

function catalogoEventos(array $f): array
{
    $pagina = filter_var($f['pagina'] ?? 1, FILTER_VALIDATE_INT);
    exigir($pagina !== false && $pagina >= 1 && $pagina <= 100000, 'Página no válida.');
    $condicion = '';
    $valores = [];
    $ahora = date('Y-m-d H:i:s');
    $fin = "TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))";
    $pasado = "$fin<'$ahora'";
    $buscar = texto($f['texto'] ?? '', 150);
    $categoria = texto($f['categoria'] ?? '', 100);
    if ($buscar !== '') {
        $condicion .=
            " AND CONCAT_WS(' ',e.titulo,e.descripcion,c.nombre," .
            ciudadCatalogoSql() .
            ",u.nombre_lugar,u.direccion) LIKE ? ESCAPE '!'";
        $valores[] = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $buscar) . '%';
    }
    if ($categoria !== '') {
        $condicion .= ' AND c.nombre=?';
        $valores[] = $categoria;
    }
    $fecha = texto($f['fecha'] ?? 'todas', 20);
    $precio = texto($f['precio'] ?? 'todos', 20);
    exigir(
        in_array($fecha, ['todas', 'proximos', 'hoy', 'manana', 'finde', 'semana', 'pasados'], true),
        'Filtro de fecha no válido.',
    );
    exigir(in_array($precio, ['todos', 'gratis', 'pago'], true), 'Filtro de precio no válido.');
    if ($fecha === 'proximos') {
        $condicion .= " AND $fin>=? AND COALESCE(x.cancelado,0)=0";
        $valores[] = $ahora;
    }
    if ($fecha === 'pasados') {
        $condicion .= " AND $fin<?";
        $valores[] = $ahora;
    }
    if (in_array($fecha, ['hoy', 'manana', 'finde', 'semana'], true)) {
        [$desde, $hasta] = fechasCatalogo($fecha, new DateTimeImmutable('today'));
        $condicion .= " AND COALESCE(e.fecha_fin,e.fecha)>=? AND e.fecha<=? AND $fin>=? AND COALESCE(x.cancelado,0)=0";
        array_push($valores, $desde, $hasta, $ahora);
    }
    $grupo = texto($f['grupo'] ?? 'todos', 20);
    exigir(in_array($grupo, ['todos', 'cerca', 'personal'], true), 'Selección no válida.');
    $ciudadPerfil = ciudadPerfilActual();
    $personalizado = false;
    if ($grupo === 'personal' && usuarioActual()) {
        $intereses = interesesCatalogo();
        if ($intereses) {
            $personalizado = true;
            $condicion .= ' AND c.nombre IN (' . implode(',', array_fill(0, count($intereses), '?')) . ')';
            array_push($valores, ...$intereses);
        }
    }
    if ($grupo === 'cerca') {
        $ciudad = texto($f['ciudad'] ?? $ciudadPerfil, 100);
        exigir(
            in_array($ciudad, require dirname(__DIR__, 2) . '/includes/ciudades.php', true),
            'Elegí una localidad de Colonia.',
        );
        $condicion .= ' AND ' . ciudadCatalogoSql() . '=?';
        $valores[] = $ciudad;
    }
    if ($precio === 'gratis') {
        $condicion .= ' AND e.precio_uyu=0';
    }
    if ($precio === 'pago') {
        $condicion .= ' AND e.precio_uyu>0';
    }
    $orden = texto($f['orden'] ?? 'fecha', 20);
    $radio = texto($f['radio'] ?? 'todos', 20);
    exigir(
        in_array($orden, ['sugerido', 'fecha', 'precio', 'popular', 'cerca'], true) &&
            in_array($radio, ['todos', '2', '5', '20', '50'], true),
        'Filtro no válido.',
    );
    $distancia = '';
    if ($orden === 'cerca' || $radio !== 'todos') {
        $lat = filter_var($f['lat'] ?? null, FILTER_VALIDATE_FLOAT);
        $lng = filter_var($f['lng'] ?? null, FILTER_VALIDATE_FLOAT);
        exigir(
            $lat !== false && $lng !== false && $lat >= -90 && $lat <= 90 && $lng >= -180 && $lng <= 180,
            'Compartí tu ubicación para ordenar por distancia.',
        );
        $lat = (float) $lat;
        $lng = (float) $lng;
        $distancia = distanciaCatalogoSql($lat, $lng);
        if ($radio !== 'todos') {
            $condicion .= " AND $distancia<=?";
            $valores[] = (int) $radio;
        }
    }
    if ($grupo === 'personal' && !$personalizado && $orden === 'sugerido') {
        $orden = 'popular';
    }
    $ordenSql = match ($orden) {
        'popular' => 'asistentes DESC,valoracion DESC,e.fecha DESC,e.id_evento',
        'precio' => 'e.precio_uyu,e.id_evento',
        'cerca' => "COALESCE(e.latitud,u.latitud) IS NULL,$distancia,e.id_evento",
        default => "($pasado),CASE WHEN $pasado THEN e.fecha END DESC,e.fecha,e.hora,e.id_evento",
    };
    $periodo = texto($f['periodo'] ?? 'todos', 20);
    exigir(in_array($periodo, ['todos', 'auto', 'proximos', 'pasados'], true), 'Período no válido.');
    $extras = [];
    $base =
        ' FROM Evento e JOIN Categoria c ON c.id_categoria=e.id_categoria JOIN Ubicacion u ON u.id_ubicacion=e.id_ubicacion
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento WHERE ' .
        condicionEventosVisibles() .
        $condicion;
    if ($periodo === 'todos') {
        $total = (int) consulta('SELECT COUNT(*)' . $base, $valores)->fetchColumn();
    } else {
        $activo = "$fin>='$ahora' AND COALESCE(x.cancelado,0)=0";
        $cuentas = consulta("SELECT SUM($activo) proximos,SUM($pasado) pasados" . $base, $valores)->fetch(
            PDO::FETCH_ASSOC,
        );
        $cuentas = array_map('intval', $cuentas);
        if ($periodo === 'auto') {
            $periodo = !$cuentas['proximos'] && $cuentas['pasados'] ? 'pasados' : 'proximos';
        }
        $total = $cuentas[$periodo];
        $condicion .= ' AND ' . ($periodo === 'proximos' ? $activo : $pasado);
        $extras = compact('periodo', 'cuentas', 'personalizado');
        if (($f['destacar'] ?? '') === '1' && $pagina === 1 && $total) {
            $prioridad =
                $ciudadPerfil !== null ? 'CASE WHEN ' . ciudadCatalogoSql() . '=? THEN 0 ELSE 1 END,' : '';
            $params = $ciudadPerfil !== null ? [...$valores, $ciudadPerfil] : $valores;
            $fechas = $periodo === 'pasados' ? 'e.fecha DESC' : 'e.fecha';
            $extras['destacados'] = listarEventos(
                $condicion .
                    " AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0
                AND COALESCE(x.visibilidad,'publico')='publico'",
                $params,
                5,
                0,
                $prioridad . "asistentes DESC,valoracion DESC,$fechas,e.hora,e.id_evento",
            );
        }
    }
    // «Cerca de mí» parte de la posición actual aunque el usuario esté de viaje.
    if ($ciudadPerfil !== null && $orden !== 'cerca') {
        $ordenSql = 'CASE WHEN ' . ciudadCatalogoSql() . '=? THEN 0 ELSE 1 END,' . $ordenSql;
        $valores[] = $ciudadPerfil;
    }
    $porPagina = 12;
    $paginas = max(1, (int) ceil($total / $porPagina));
    $pagina = min($pagina, $paginas);
    return $extras + [
        'eventos' => listarEventos($condicion, $valores, $porPagina, ($pagina - 1) * $porPagina, $ordenSql),
        'total' => $total,
        'pagina' => $pagina,
        'paginas' => $paginas,
    ];
}
function validarEstilo($icono, $color): void
{
    exigir(
        in_array(
            $icono,
            ['corazon', 'estrella', 'musica', 'comunidad', 'deporte', 'cultura', 'brujula', 'tienda'],
            true,
        ) && in_array($color, ['violeta', 'azul', 'verde', 'rosa', 'naranja', 'indigo'], true),
        'Elegí un estilo válido.',
    );
}
function notificar(
    int $uid,
    string $tipo,
    string $mensaje,
    ?int $evento = null,
    ?string $clave = null,
    ?string $clase = null,
    ?int $actor = null,
    ?int $comentario = null,
): void {
    // Revisar el acceso del destinatario, no el de quien está realizando la acción.
    if (
        $evento !== null &&
        !consulta(
            'SELECT 1 FROM Evento e LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento WHERE e.id_evento=? AND ' .
                condicionEventosVisibles($uid),
            [$evento],
        )->fetchColumn()
    ) {
        return;
    }
    $campo = in_array($tipo, ['comentarios', 'recordatorios', 'cambios', 'social'], true)
        ? $tipo
        : 'cambios';
    $p = consulta('SELECT * FROM PerfilExtra WHERE id_usuario=?', [$uid])->fetch(PDO::FETCH_ASSOC);
    $clase ??= $tipo;
    if ($p && (!$p[$campo] || in_array($clase, explode(',', $p['silenciados']), true))) {
        return;
    }
    $insertado = consulta(
        'INSERT IGNORE INTO Notificacion(id_usuario,tipo,texto,id_evento,clave,clase,actor,comentario) VALUES(?,?,?,?,?,?,?,?)',
        [$uid, $tipo, $mensaje, $evento, $clave, $clase, $actor, $comentario],
    )->rowCount();
    if ($insertado && $p && $p['correo'] && $clase !== 'colaboracion') {
        consulta('INSERT INTO CorreoPendiente(id_usuario,texto) VALUES(?,?)', [$uid, $mensaje]);
    }
}
function avisarParticipantes(int $id, string $mensaje, string $clase = 'cambios'): void
{
    $ids = consulta(
        "SELECT id_usuario FROM Participacion WHERE id_evento=? AND estado IN ('voy','interesa','espera')
        UNION SELECT id_usuario FROM Entrada WHERE id_evento=?",
        [$id, $id],
    )->fetchAll(PDO::FETCH_COLUMN);
    foreach ($ids as $uid) {
        if ((int) $uid !== usuarioActual()) {
            notificar((int) $uid, 'cambios', $mensaje, $id, null, $clase);
        }
    }
}

function avisarEdicionEvento(array $antes, bool $avisarOtrosCambios = true): void
{
    $id = (int) $antes['id_evento'];
    $nuevo = consulta('SELECT titulo,fecha,hora,fecha_fin,hora_fin,estado FROM Evento WHERE id_evento=?', [
        $id,
    ])->fetch(PDO::FETCH_ASSOC);
    $cambio = false;
    foreach (['fecha', 'hora', 'fecha_fin', 'hora_fin'] as $campo) {
        if ($nuevo[$campo] !== $antes[$campo]) {
            $cambio = true;
        }
    }
    if ($nuevo['estado'] !== 'Aprobado') {
        // Una edición pendiente todavía no es pública. No exponer datos en revisión.
        if ($cambio || $antes['estado'] === 'Aprobado') {
            $ids = consulta('SELECT id_usuario FROM Entrada WHERE id_evento=?', [$id])->fetchAll(
                PDO::FETCH_COLUMN,
            );
            foreach ($ids as $uid) {
                if ((int) $uid !== usuarioActual()) {
                    notificar(
                        (int) $uid,
                        'cambios',
                        'Un evento con entrada cambió y está en revisión. Consultá Mis entradas antes de salir.',
                    );
                }
            }
        }
        return;
    }
    if ($cambio || $antes['estado'] !== 'Aprobado') {
        $inicio = date('d/m/Y H:i', strtotime($nuevo['fecha'] . ' ' . $nuevo['hora']));
        $fin = $nuevo['fecha_fin'] ? ' hasta el ' . date('d/m/Y H:i', fechaFin($nuevo)) : '';
        $prefijo = $cambio ? 'Cambio de fecha u horario en ' : 'Horario confirmado para ';
        avisarParticipantes(
            $id,
            $prefijo .
                $nuevo['titulo'] .
                ' · ' .
                $inicio .
                $fin .
                '. Si descargaste tu entrada, volvé a descargarla.',
            'horario',
        );
    } elseif ($avisarOtrosCambios) {
        avisarParticipantes($id, 'Se actualizó el evento: ' . $nuevo['titulo']);
    }
}
function recordatorios(): void
{
    $uid = usuarioActual();
    if (!$uid) {
        return;
    }
    // El plazo personalizado sustituye el aviso de 24 h por participación.
    $eventos = consulta(
        "SELECT e.id_evento,e.titulo,e.fecha,e.hora FROM Evento e
        LEFT JOIN Participacion p ON p.id_evento=e.id_evento AND p.id_usuario=? AND p.estado IN ('voy','interesa')
        LEFT JOIN AvisoGuardado g ON g.id_evento=e.id_evento AND g.id_usuario=?
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento
        WHERE (p.id_usuario IS NOT NULL OR g.horas IS NOT NULL) AND " .
            condicionEventosVisibles() .
            "
        AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0
        AND TIMESTAMP(e.fecha,e.hora) BETWEEN ? AND DATE_ADD(?,INTERVAL COALESCE(g.horas,24) HOUR)",
        [$uid, $uid, date('Y-m-d H:i:s'), date('Y-m-d H:i:s')],
    )->fetchAll(PDO::FETCH_ASSOC);
    foreach ($eventos as $e) {
        notificar(
            $uid,
            'recordatorios',
            'Tu plan se acerca: ' . $e['titulo'],
            (int) $e['id_evento'],
            'recordatorio-' . $uid . '-' . $e['id_evento'] . '-' . $e['fecha'] . '-' . $e['hora'],
        );
    }
}
function promocionarEspera(array $evento): void
{
    if (!$evento['cupo']) {
        $libres = PHP_INT_MAX;
    } else {
        $libres =
            (int) $evento['cupo'] -
            (int) consulta("SELECT COUNT(*) FROM Participacion WHERE id_evento=? AND estado='voy'", [
                $evento['id_evento'],
            ])->fetchColumn();
    }
    if ($libres <= 0) {
        return;
    }
    $limite = $libres === PHP_INT_MAX ? '' : ' LIMIT ' . (int) $libres;
    $espera = consulta(
        "SELECT id_usuario FROM Participacion WHERE id_evento=? AND estado='espera'
        ORDER BY actualizado,id_usuario" . $limite,
        [$evento['id_evento']],
    )->fetchAll(PDO::FETCH_COLUMN);
    foreach ($espera as $uid) {
        consulta("UPDATE Participacion SET estado='voy' WHERE id_evento=? AND id_usuario=?", [
            $evento['id_evento'],
            $uid,
        ]);
        notificar(
            (int) $uid,
            'cambios',
            'Se liberó un lugar. Ya estás en la lista de asistentes.',
            (int) $evento['id_evento'],
        );
    }
}
function guardarImagen(string $campo): string
{
    $f = $_FILES[$campo] ?? null;
    exigir(
        is_array($f) &&
            ($f['error'] ?? null) === UPLOAD_ERR_OK &&
            is_int($f['size'] ?? null) &&
            $f['size'] > 0 &&
            $f['size'] <= 5 * 1024 * 1024 &&
            is_string($f['tmp_name'] ?? null) &&
            is_uploaded_file($f['tmp_name']),
        'Elegí una imagen de hasta 5 MB.',
    );
    $tipos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $tipo = mime_content_type($f['tmp_name']);
    exigir(
        isset($tipos[$tipo]) && getimagesize($f['tmp_name']) !== false,
        'La imagen debe ser JPG, PNG o WebP.',
    );
    $directorio = dirname(__DIR__, 2) . '/public/img/eventos';
    if (!is_dir($directorio)) {
        mkdir($directorio, 0755, true);
    }
    $ruta =
        'public/img/eventos/' .
        ($campo === 'foto' ? 'foto-' : '') .
        bin2hex(random_bytes(16)) .
        '.' .
        $tipos[$tipo];
    exigir(
        move_uploaded_file($f['tmp_name'], dirname(__DIR__, 2) . '/' . $ruta),
        'No se pudo guardar la imagen.',
        500,
    );
    return $ruta;
}
function distanciaMetros(float $a, float $b, float $c, float $d): float
{
    $v =
        sin(deg2rad($c - $a) / 2) ** 2 +
        cos(deg2rad($a)) * cos(deg2rad($c)) * sin(deg2rad($d - $b) / 2) ** 2;
    return 6371000 * 2 * atan2(sqrt($v), sqrt(max(0, 1 - $v)));
}
function puntosUsuario(int $id): array
{
    $asistencias = (int) consulta('SELECT COUNT(*) FROM Asistencia WHERE id_usuario=?', [
        $id,
    ])->fetchColumn();
    $creados = (int) consulta("SELECT COUNT(*) FROM Evento WHERE id_usuario=? AND estado='Aprobado'", [
        $id,
    ])->fetchColumn();
    $fotos = (int) consulta('SELECT COUNT(*) FROM FotoEvento WHERE id_usuario=? AND visible=1', [
        $id,
    ])->fetchColumn();
    return calcularLogros($asistencias, $creados, $fotos);
}
function calcularLogros(int $asistencias, int $creados, int $fotos): array
{
    $valores = ['asistencias' => 20, 'creados' => 30, 'fotos' => 5];
    $puntos =
        $asistencias * $valores['asistencias'] +
        $creados * $valores['creados'] +
        $fotos * $valores['fotos'];
    $metas = [
        [
            'nombre' => 'Primer encuentro',
            'actual' => $asistencias,
            'objetivo' => 1,
            'requisito' => '1 asistencia',
        ],
        [
            'nombre' => 'Explorador local',
            'actual' => $asistencias,
            'objetivo' => 5,
            'requisito' => '5 asistencias',
        ],
        [
            'nombre' => 'Organizador',
            'actual' => $creados,
            'objetivo' => 1,
            'requisito' => '1 evento aprobado',
        ],
        [
            'nombre' => 'Coleccionista de recuerdos',
            'actual' => $fotos,
            'objetivo' => 1,
            'requisito' => '1 foto visible',
        ],
    ];
    $insignias = array_column(array_filter($metas, fn($m) => $m['actual'] >= $m['objetivo']), 'nombre');
    return compact('asistencias', 'creados', 'fotos', 'puntos', 'insignias', 'valores', 'metas') + [
        'nivel' => 1 + intdiv($puntos, 100),
    ];
}

// Los contadores y sus listados deben aplicar los mismos permisos al evento.
function origenActividadPerfil(int $persona, string $tipo, bool $vistaPrevia = false): string
{
    $publico = $vistaPrevia || $persona !== usuarioActual();
    exigir($persona > 0, 'Ingresá para ver tu perfil.', 401);
    if ($tipo === 'vistos') {
        exigir(!$publico, 'El historial es privado.', 403);
        $origen =
            '(SELECT id_evento,MAX(dia) fecha FROM VisitaEvento WHERE id_usuario=? GROUP BY id_evento) a';
    } else {
        exigir($tipo === 'fotos', 'Actividad no válida.');
        exigir(!bloqueado($persona), 'Perfil no disponible.', 404);
        exigir(!$publico || privacidadPerfil($persona)['fotos'], 'Galería no disponible.', 403);
        $origen =
            '(SELECT id_evento,id,imagen,descripcion,fecha FROM FotoEvento WHERE id_usuario=? AND visible=1) a';
    }
    $sql = " FROM $origen JOIN Evento e ON e.id_evento=a.id_evento
        LEFT JOIN EventoExtra x ON x.id_evento=e.id_evento";
    if ($tipo === 'vistos') {
        $sql .= ' LEFT JOIN Ubicacion u ON u.id_ubicacion=e.id_ubicacion';
    }
    $sql .= ' WHERE ' . condicionEventosVisibles();
    if ($tipo === 'fotos' && $publico) {
        $sql .= " AND e.estado='Aprobado' AND COALESCE(x.visibilidad,'publico')='publico'";
    }
    return $sql;
}

function actividadPerfil(int $persona, string $tipo, int $pagina, bool $vistaPrevia = false): array
{
    $origen = origenActividadPerfil($persona, $tipo, $vistaPrevia);
    $campos = 'e.id_evento,e.titulo,x.ciudad,a.fecha';
    if ($tipo === 'vistos') {
        $sql = "SELECT $campos,u.direccion,COALESCE(e.latitud,u.latitud) lat,COALESCE(e.longitud,u.longitud) lng
            $origen ORDER BY a.fecha DESC,e.id_evento DESC";
    } else {
        $sql = "SELECT $campos,a.id,a.descripcion $origen ORDER BY a.fecha DESC,a.id DESC";
    }
    $tamano = 6;
    $filas = consulta($sql . ' LIMIT ' . ($tamano + 1) . ' OFFSET ' . ($pagina - 1) * $tamano, [
        $persona,
    ])->fetchAll(PDO::FETCH_ASSOC);
    $items = array_slice($filas, 0, $tamano);
    if ($tipo === 'vistos') {
        foreach ($items as $i => $evento) {
            if (trim($evento['ciudad'] ?? '') === '') {
                $items[$i]['ciudad'] = ciudadTarjetaAnterior($evento);
            }
            unset($items[$i]['direccion'], $items[$i]['lat'], $items[$i]['lng']);
        }
    } else {
        foreach ($items as $i => $foto) {
            $items[$i]['imagen'] = 'index.php?ruta=api&accion=foto-evento&id=' . $foto['id'];
        }
    }
    return ['items' => $items, 'hayMas' => count($filas) > $tamano];
}
