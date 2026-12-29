<?php
require_once dirname(__DIR__) . '/models/eventos.php';
require_once dirname(__DIR__) . '/models/guardados.php';
require_once dirname(__DIR__) . '/models/comunidad.php';
require_once dirname(__DIR__) . '/models/entradas.php';
require_once dirname(__DIR__) . '/models/control-acceso.php';
require_once dirname(__DIR__) . '/models/cupones.php';
require_once dirname(__DIR__) . '/models/estadisticas-evento.php';
require_once dirname(__DIR__) . '/models/notificaciones.php';
require_once dirname(__DIR__) . '/models/moderacion.php';
require_once dirname(__DIR__) . '/models/publicaciones.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
// Solo la imagen creada por esta petición se descarta si el guardado falla.
$imagenNueva = null;
$imagenConfirmada = false;

try {
    $accion = texto($_GET['accion'] ?? '', 40);
    $id = filter_var($_GET['id'] ?? 0, FILTER_VALIDATE_INT);
    exigir($id !== false && $id >= 0, 'El identificador no es válido.');
    $uid = usuarioActual();
    $datos = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        exigir($uid > 0, 'Ingresá a tu cuenta para continuar.', 401);
        exigir(
            hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''),
            'La sesión cambió. Recargá la página.',
            403,
        );
        $datos = str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')
            ? json_decode(file_get_contents('php://input'), true)
            : $_POST;
        exigir(is_array($datos), 'Datos inválidos.');
    } else {
        exigir($_SERVER['REQUEST_METHOD'] === 'GET', 'Método no permitido.', 405);
    }
    $respuesta = ['ok' => true];

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        switch ($accion) {
            case 'inicio':
                recordatorios();
                $ciudadMapa = $_GET['ciudad'] ?? null;
                $ciudadPerfil =
                    is_string($ciudadMapa) && isset(CIUDADES_PERFIL[$ciudadMapa])
                        ? $ciudadMapa
                        : ciudadPerfilActual();
                $respuesta = [
                    'usuario' => $uid
                        ? [
                            'id' => $uid,
                            'nombre' => $_SESSION['username'],
                            'admin' => esAdmin(),
                            'rol' => consulta('SELECT rol FROM Usuario WHERE id_usuario=?', [
                                $uid,
                            ])->fetchColumn(),
                        ]
                        : null,
                    'ciudadPerfil' => $ciudadPerfil,
                    'centroMapa' => CIUDADES_PERFIL[$ciudadPerfil ?? 'Juan Lacaze'],
                    'csrf' => $_SESSION['csrf'],
                    'hoy' => date('Y-m-d'),
                    'fecha_maxima' => (new DateTimeImmutable('today'))->modify('+1 year')->format('Y-m-d'),
                    'ciudades' => require __DIR__ . '/../../includes/ciudades.php',
                    'eventos' => ($_GET['resumen'] ?? '') === '1' ? [] : listarEventos(),
                    'categorias' => consulta(
                        'SELECT MIN(id_categoria) id_categoria,nombre FROM Categoria GROUP BY nombre ORDER BY nombre',
                    )->fetchAll(PDO::FETCH_ASSOC),
                    'cortesPublicos' => CORTES_PUBLICOS,
                    'cortes' => CORTES_PUBLICOS
                        ? consulta(
                            "SELECT ciudad,descripcion,fecha_inicio,fecha_fin,recorrido FROM CorteCalle WHERE estado='Aprobado' AND fecha_inicio<=? AND fecha_fin>=?",
                            [date('Y-m-d H:i:s'), date('Y-m-d H:i:s')],
                        )->fetchAll(PDO::FETCH_ASSOC)
                        : [],
                    'avisos' => $uid ? totalSinLeer($uid) : 0,
                ];
                break;
            case 'catalogo':
                $respuesta = catalogoEventos($_GET);
                break;
            case 'foto-evento':
                servirFotoEvento($id);
                return;
            case 'evento':
                $e = obtenerEvento($id);
                consulta(
                    'INSERT IGNORE INTO VisitaEvento(id_evento,visitante,id_usuario,dia) VALUES(?,?,?,?)',
                    [$id, hash('sha256', session_id()), $uid ?: null, date('Y-m-d')],
                );
                $detalle = detallePublicacion($e);
                if ($e['estado'] === 'Rechazado' && in_array('editar', $detalle['permisos'], true)) {
                    $detalle['rechazo'] =
                        consulta('SELECT motivo FROM RechazoEvento WHERE id_evento=?', [
                            $id,
                        ])->fetchColumn() ?:
                        '';
                }
                $respuesta = [
                    'evento' => $detalle,
                    'relacionados' => eventosRelacionados($detalle),
                    'puntuaciones' => consulta(
                        'SELECT estrellas,COUNT(*) cantidad FROM Valoracion WHERE id_evento=? GROUP BY estrellas',
                        [$id],
                    )->fetchAll(PDO::FETCH_KEY_PAIR),
                    'comentarios' => consulta(
                        "SELECT c.id,c.texto,c.fecha,u.username,u.id_usuario FROM Comentario c JOIN Usuario u ON u.id_usuario=c.id_usuario WHERE c.id_evento=? AND c.visible=1 AND NOT EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.tipo='bloquear' AND ((r.origen=? AND r.destino=c.id_usuario) OR (r.destino=? AND r.origen=c.id_usuario))) ORDER BY c.fecha DESC",
                        [$id, $uid, $uid],
                    )->fetchAll(PDO::FETCH_ASSOC),
                    'fotos' => consulta(
                        "SELECT f.id,f.id_usuario,f.id_evento,f.descripcion,f.fecha,u.username,
                        CONCAT('index.php?ruta=api&accion=foto-evento&id=',f.id) imagen FROM FotoEvento f JOIN Usuario u ON u.id_usuario=f.id_usuario
                        WHERE f.id_evento=? AND " .
                            condicionFotosVisibles() .
                            ' ORDER BY f.fecha DESC',
                        [$id],
                    )->fetchAll(PDO::FETCH_ASSOC),
                    'listas' => $uid
                        ? consulta('SELECT * FROM ListaEvento WHERE id_usuario=?', [$uid])->fetchAll(
                            PDO::FETCH_ASSOC,
                        )
                        : [],
                    'grupos' => $uid
                        ? consulta(
                            'SELECT g.* FROM Grupo g JOIN MiembroGrupo m ON m.id_grupo=g.id WHERE m.id_usuario=?',
                            [$uid],
                        )->fetchAll(PDO::FETCH_ASSOC)
                        : [],
                ];
                break;
            case 'actividad-perfil':
                $respuesta = actividadPerfil(
                    $id ?: $uid,
                    texto($_GET['tipo'] ?? '', 20),
                    entero($_GET['pagina'] ?? 1, 'Página no válida.', 1, 100000),
                    ($_GET['vista'] ?? '') === 'visitante',
                );
                break;
            case 'perfil':
                $persona = $id ?: $uid;
                exigir($persona > 0, 'Ingresá para ver tu perfil.', 401);
                exigir(!bloqueado($persona), 'Perfil no disponible.', 404);
                $p = consulta(
                    'SELECT u.id_usuario,u.username,u.rol,p.ubicacion,p.avatar,COALESCE(x.bio,\'\') bio,COALESCE(x.intereses,\'\') intereses FROM Usuario u LEFT JOIN PerfilUsuario p ON p.id_usuario=u.id_usuario LEFT JOIN PerfilExtra x ON x.id_usuario=u.id_usuario WHERE u.id_usuario=?',
                    [$persona],
                )->fetch(PDO::FETCH_ASSOC);
                exigir((bool) $p, 'Perfil no encontrado.', 404);
                $p['seguidores'] = (int) consulta(
                    "SELECT COUNT(*) FROM RelacionUsuario WHERE destino=? AND tipo='seguir'",
                    [$persona],
                )->fetchColumn();
                $p['siguiendo'] = (bool) consulta(
                    "SELECT 1 FROM RelacionUsuario WHERE origen=? AND destino=? AND tipo='seguir'",
                    [$uid, $persona],
                )->fetchColumn();
                $p['propio'] = $persona === $uid;
                $privacidad = privacidadPerfil($persona);
                if (!$p['propio'] || ($_GET['vista'] ?? '') === 'visitante') {
                    $respuesta = perfilPublico($p, $privacidad, $p['propio']);
                    break;
                }
                $respuesta = [
                    'perfil' => $p,
                    'logros' => puntosUsuario($persona),
                    'eventos' => listarEventos(' AND e.id_usuario=?', [$persona]),
                ];
                $respuesta['privacidad'] = $privacidad;
                $respuesta['fotosDisponibles'] = (int) consulta(
                    'SELECT COUNT(*)' . origenActividadPerfil($persona, 'fotos'),
                    [$persona],
                )->fetchColumn();
                $respuesta['email'] = consulta('SELECT email FROM Usuario WHERE id_usuario=?', [
                    $uid,
                ])->fetchColumn();
                $respuesta['planes'] = listarEventos(
                    " AND (e.id_evento IN(SELECT id_evento FROM Participacion WHERE id_usuario=? AND estado IN ('voy','interesa','espera'))
                    OR e.id_evento IN(SELECT id_evento FROM Asistencia WHERE id_usuario=?))",
                    [$uid, $uid],
                );
                $respuesta['preferencias'] = consulta(
                    'SELECT comentarios,recordatorios,cambios,social,correo FROM PerfilExtra WHERE id_usuario=?',
                    [$uid],
                )->fetch(PDO::FETCH_ASSOC) ?: [
                    'comentarios' => 1,
                    'recordatorios' => 1,
                    'cambios' => 1,
                    'social' => 1,
                    'correo' => 0,
                ];
                $respuesta['bloqueados'] = consulta(
                    "SELECT u.id_usuario,u.username FROM Usuario u JOIN RelacionUsuario r ON r.destino=u.id_usuario WHERE r.origen=? AND r.tipo='bloquear'",
                    [$uid],
                )->fetchAll(PDO::FETCH_ASSOC);
                $respuesta['vistos'] = (int) consulta(
                    'SELECT COUNT(*)' . origenActividadPerfil($uid, 'vistos'),
                    [$uid],
                )->fetchColumn();
                break;
            case 'listas':
                $respuesta += datosGuardados($uid, $id);
                break;
            case 'lista-publica':
                $respuesta = leerListaCompartida(texto($_GET['token'] ?? '', 49));
                break;
            case 'notificaciones':
                $respuesta += bandejaAvisos($uid, $_GET);
                break;
            case 'comunidad':
                $respuesta += datosComunidad($uid);
                if (($_GET['resumen'] ?? '') === '1') {
                    unset($respuesta['feed']);
                }
                break;
            case 'entradas':
                $respuesta += misEntradas($uid, $id);
                break;
            case 'control-acceso':
                $respuesta += controlDelEvento($id);
                break;
            case 'asistentes':
                exportarPuerta($id);
                exit();
            case 'colaboradores':
                $respuesta += panelEquipo($id);
                break;
            case 'cupones':
                $e = eventoGestionable($id, 'cupones');
                $respuesta['evento'] = fichaGestionEvento($e) + ['precio_uyu' => $e['precio_uyu']];
                $respuesta['cupones'] = cuponesEvento($id, date('Y-m-d H:i:s'));
                break;
            case 'estadisticas':
                $respuesta += estadisticasEvento($id);
                break;
            case 'publicaciones':
                $respuesta['publicaciones'] = publicacionesDelUsuario();
                break;
            case 'gestion-publicacion':
                $respuesta += gestionPublicacion($id);
                break;
            case 'reportes':
                $respuesta += listadoReportes($_GET);
                break;
            case 'reporte':
                $respuesta += detalleReporte($id);
                break;
            case 'foto-reporte':
                servirFotoReporte($id);
                exit();
            default:
                throw new RuntimeException('Acción no encontrada.', 404);
        }
    } else {
        switch ($accion) {
            case 'aviso-guardado':
                $pdo->beginTransaction();
                guardarAviso($uid, obtenerEvento($id), $datos['horas'] ?? null);
                $pdo->commit();
                break;
            case 'favorito':
                obtenerEvento($id);
                if (!empty($datos['activo'])) {
                    consulta('INSERT IGNORE INTO EventoFavorito(id_usuario,id_evento) VALUES(?,?)', [
                        $uid,
                        $id,
                    ]);
                } else {
                    consulta('DELETE FROM EventoFavorito WHERE id_usuario=? AND id_evento=?', [$uid, $id]);
                }
                break;
            case 'participar':
                $estado = texto($datos['estado'] ?? '', 15);
                exigir(in_array($estado, ['voy', 'interesa', 'no-voy'], true), 'Elegí un estado válido.');
                $pdo->beginTransaction();
                consulta('SELECT id_evento FROM Evento WHERE id_evento=? FOR UPDATE', [$id]);
                $e = obtenerEvento($id);
                exigir(
                    $e['estado'] === 'Aprobado' && !$e['cancelado'] && fechaFin($e) >= time(),
                    'Este evento no está aprobado, ya terminó o fue cancelado.',
                );
                $anterior = consulta(
                    'SELECT estado FROM Participacion WHERE id_evento=? AND id_usuario=?',
                    [$id, $uid],
                )->fetchColumn();
                if (
                    $estado === 'voy' &&
                    $anterior !== 'voy' &&
                    $e['cupo'] &&
                    $e['asistentes'] >= $e['cupo']
                ) {
                    $estado = 'espera';
                }
                consulta(
                    'INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(?,?,?) ON DUPLICATE KEY UPDATE estado=VALUES(estado),actualizado=CURRENT_TIMESTAMP(6)',
                    [$uid, $id, $estado],
                );
                if ($anterior === 'voy' && $estado !== 'voy') {
                    promocionarEspera($e);
                }
                $pdo->commit();
                $respuesta['estado'] = $estado;
                break;
            case 'comentar':
                $e = obtenerEvento($id);
                $contenido = texto($datos['texto'] ?? '', 1000);
                exigir($contenido !== '', 'Escribí un comentario.');
                consulta('INSERT INTO Comentario(id_usuario,id_evento,texto) VALUES(?,?,?)', [
                    $uid,
                    $id,
                    $contenido,
                ]);
                if ((int) $e['id_usuario'] !== $uid) {
                    notificar(
                        (int) $e['id_usuario'],
                        'comentarios',
                        $_SESSION['username'] . ' comentó en ' . $e['titulo'],
                        $id,
                        null,
                        'comentarios',
                        $uid,
                        (int) $pdo->lastInsertId(),
                    );
                }
                break;
            case 'valorar':
                obtenerEvento($id);
                $estrellas = entero($datos['estrellas'] ?? null, 'Elegí de una a cinco estrellas.', 1, 5);
                consulta(
                    'INSERT INTO Valoracion(id_usuario,id_evento,estrellas) VALUES(?,?,?) ON DUPLICATE KEY UPDATE estrellas=VALUES(estrellas)',
                    [$uid, $id, $estrellas],
                );
                break;
            case 'asistencia':
                $e = obtenerEvento($id);
                exigir(
                    $e['estado'] === 'Aprobado' &&
                        !$e['cancelado'] &&
                        time() >= strtotime($e['fecha'] . ' ' . $e['hora']) - 3600 &&
                        time() <= fechaFin($e),
                    'La asistencia se confirma en eventos aprobados, desde una hora antes y hasta el final del evento.',
                );
                exigir($e['lat'] !== null && $e['lng'] !== null, 'El evento no tiene ubicación.');
                $lat = filter_var($datos['lat'] ?? null, FILTER_VALIDATE_FLOAT);
                $lng = filter_var($datos['lng'] ?? null, FILTER_VALIDATE_FLOAT);
                exigir(
                    $lat !== false && $lng !== false && abs($lat) <= 90 && abs($lng) <= 180,
                    'La ubicación no es válida.',
                );
                $distancia = distanciaMetros($lat, $lng, (float) $e['lat'], (float) $e['lng']);
                exigir(
                    $distancia <= (int) $e['radio_m'],
                    'Estás fuera del radio de asistencia (' . $e['radio_m'] . ' m).',
                );
                consulta('INSERT IGNORE INTO Asistencia(id_usuario,id_evento,distancia_m) VALUES(?,?,?)', [
                    $uid,
                    $id,
                    (int) round($distancia),
                ]);
                break;
            case 'foto':
                obtenerEvento($id);
                $descripcion = texto($datos['descripcion'] ?? '', 180);
                $imagenNueva = guardarImagen('foto');
                consulta(
                    'INSERT INTO FotoEvento(id_evento,id_usuario,imagen,descripcion) VALUES(?,?,?,?)',
                    [$id, $uid, $imagenNueva, $descripcion],
                );
                $imagenConfirmada = true;
                break;
            case 'ocultar-foto':
                $foto = consulta('SELECT * FROM FotoEvento WHERE id=?', [$id])->fetch(PDO::FETCH_ASSOC);
                exigir((bool) $foto, 'Foto no encontrada.', 404);
                $e = obtenerEvento((int) $foto['id_evento']);
                exigir(
                    (int) $foto['id_usuario'] === $uid || in_array('fotos', permisosEvento($e), true),
                    'No tenés permiso.',
                    403,
                );
                consulta('UPDATE FotoEvento SET visible=0 WHERE id=?', [$id]);
                break;
            case 'lista':
            case 'lista-editar':
                $pdo->beginTransaction();
                if ($accion === 'lista-editar') {
                    exigir($id > 0, 'Elegí una lista.');
                }
                $lista = guardarLista($uid, $accion === 'lista' ? 0 : $id, $datos);
                if ($accion === 'lista' && isset($datos['eventos'])) {
                    agregarALaLista($uid, $lista, $datos['eventos']);
                }
                $pdo->commit();
                $respuesta['id'] = $lista;
                break;
            case 'lista-compartir':
            case 'lista-eliminar':
            case 'lista-agregar':
                $pdo->beginTransaction();
                if ($accion === 'lista-agregar') {
                    agregarALaLista($uid, $id, $datos['eventos'] ?? null);
                } elseif ($accion === 'lista-eliminar') {
                    validarListaPropia($id, $uid);
                    consulta('DELETE FROM ListaEvento WHERE id=? AND id_usuario=?', [$id, $uid]);
                } else {
                    exigir(is_bool($datos['publica'] ?? null), 'Elegí si querés compartir la lista.');
                    compartirLista($uid, $id, $datos['publica']);
                }
                $pdo->commit();
                break;
            case 'lista-evento':
                $lista = entero($datos['lista'] ?? null, 'La lista no es válida.');
                $pdo->beginTransaction();
                if (!empty($datos['quitar'])) {
                    validarListaPropia($lista, $uid);
                    consulta('DELETE FROM ListaItem WHERE id_lista=? AND id_evento=?', [$lista, $id]);
                } else {
                    agregarALaLista($uid, $lista, [$id]);
                }
                $pdo->commit();
                break;
            case 'leer':
                cambiarAviso($uid, $id, 'leer');
                $respuesta['avisos'] = totalSinLeer($uid);
                break;
            case 'gestionar-aviso':
                exigir($id > 0, 'Elegí un aviso.');
                cambiarAviso($uid, $id, texto($datos['operacion'] ?? '', 20));
                $respuesta['avisos'] = totalSinLeer($uid);
                break;
            case 'preferencias-avisos':
                guardarPreferenciasAvisos($uid, $datos);
                break;
            case 'privacidad':
                guardarPrivacidad($uid, $datos);
                $respuesta['mensaje'] = 'Privacidad actualizada.';
                break;
            case 'preferencias':
                consulta(
                    'INSERT INTO PerfilExtra(id_usuario,comentarios,recordatorios,cambios,social,correo) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE comentarios=VALUES(comentarios),recordatorios=VALUES(recordatorios),cambios=VALUES(cambios),social=VALUES(social),correo=VALUES(correo)',
                    [
                        $uid,
                        (int) !empty($datos['comentarios']),
                        (int) !empty($datos['recordatorios']),
                        (int) !empty($datos['cambios']),
                        (int) !empty($datos['social']),
                        (int) !empty($datos['correo']),
                    ],
                );
                break;
            case 'bio':
                consulta(
                    'INSERT INTO PerfilExtra(id_usuario,bio,intereses) VALUES(?,?,?) ON DUPLICATE KEY UPDATE bio=VALUES(bio),intereses=VALUES(intereses)',
                    [$uid, texto($datos['bio'] ?? '', 300), texto($datos['intereses'] ?? '', 500)],
                );
                break;
            case 'seguir':
            case 'bloquear':
                exigir(
                    $id !== $uid &&
                        (bool) consulta('SELECT 1 FROM Usuario WHERE id_usuario=?', [$id])->fetchColumn(),
                    'Usuario inválido.',
                );
                if ($accion === 'seguir') {
                    exigir(!bloqueado($id), 'No podés seguir a este usuario.', 403);
                }
                if (!empty($datos['activo'])) {
                    if ($accion === 'seguir') {
                        exigir(
                            privacidadPerfil($id)['seguidores'],
                            'Este perfil no acepta nuevos seguidores.',
                            403,
                        );
                    }
                    $insertado = consulta(
                        'INSERT IGNORE INTO RelacionUsuario(origen,destino,tipo) VALUES(?,?,?)',
                        [$uid, $id, $accion],
                    )->rowCount();
                    if ($accion === 'seguir' && $insertado) {
                        notificar(
                            $id,
                            'social',
                            $_SESSION['username'] . ' comenzó a seguirte.',
                            null,
                            null,
                            'seguidores',
                            $uid,
                        );
                    }
                    if ($accion === 'bloquear') {
                        consulta(
                            "DELETE FROM RelacionUsuario WHERE tipo='seguir' AND ((origen=? AND destino=?) OR (origen=? AND destino=?))",
                            [$uid, $id, $id, $uid],
                        );
                    }
                } else {
                    consulta('DELETE FROM RelacionUsuario WHERE origen=? AND destino=? AND tipo=?', [
                        $uid,
                        $id,
                        $accion,
                    ]);
                }
                break;
            case 'grupo':
            case 'grupo-editar':
            case 'grupo-unir':
            case 'grupo-salir':
            case 'grupo-transferir':
            case 'grupo-expulsar':
            case 'grupo-eliminar':
            case 'grupo-codigo':
            case 'grupo-evento':
            case 'grupo-quitar-evento':
                $pdo->beginTransaction();
                $respuesta['id'] = gestionarGrupo($accion, $uid, $id, $datos);
                if ($accion === 'grupo' && isset($datos['evento'])) {
                    gestionarGrupo('grupo-evento', $uid, entero($datos['evento'], 'Evento inválido.'), [
                        'grupo' => $respuesta['id'],
                    ]);
                }
                $pdo->commit();
                break;
            case 'invitacion':
                $e = consulta(
                    "SELECT e.id_evento,e.id_usuario FROM Evento e JOIN EventoExtra x ON x.id_evento=e.id_evento WHERE x.codigo=? AND x.visibilidad='privado' AND e.estado='Aprobado' AND x.cancelado=0",
                    [texto($datos['codigo'] ?? '', 32)],
                )->fetch(PDO::FETCH_ASSOC);
                exigir($e && !bloqueado((int) $e['id_usuario']), 'Código inválido o evento no disponible.');
                consulta('INSERT IGNORE INTO Invitacion(id_usuario,id_evento) VALUES(?,?)', [
                    $uid,
                    $e['id_evento'],
                ]);
                $respuesta['id'] = (int) $e['id_evento'];
                break;
            case 'reportar':
                $tipo = texto($datos['tipo'] ?? 'evento', 15);
                $motivo = texto($datos['motivo'] ?? '', 500);
                exigir($motivo !== '', 'Indicá el motivo.');
                if ($tipo === 'evento') {
                    obtenerEvento($id);
                } elseif ($tipo === 'usuario') {
                    exigir(
                        (bool) consulta('SELECT 1 FROM Usuario WHERE id_usuario=?', [$id])->fetchColumn(),
                        'Usuario no encontrado.',
                        404,
                    );
                } elseif (in_array($tipo, ['comentario', 'foto'], true)) {
                    $tabla = $tipo === 'foto' ? 'FotoEvento' : 'Comentario';
                    $eid = consulta('SELECT id_evento FROM ' . $tabla . ' WHERE id=?', [
                        $id,
                    ])->fetchColumn();
                    exigir((bool) $eid, 'Contenido no encontrado.', 404);
                    obtenerEvento((int) $eid);
                } else {
                    exigir(false, 'Tipo de reporte inválido.');
                }
                consulta('INSERT INTO Reporte(id_usuario,tipo,destino,motivo) VALUES(?,?,?,?)', [
                    $uid,
                    $tipo,
                    $id,
                    $motivo,
                ]);
                break;
            case 'moderar':
                revisarReporte($id, $datos);
                break;
            case 'cancelar':
                $e = eventoGestionable($id, 'equipo');
                actividadEquipo(
                    $id,
                    'cancelacion',
                    !empty($datos['cancelado']) ? 'canceló el evento' : 'reactivó el evento',
                );
                consulta(
                    'INSERT INTO EventoExtra(id_evento,cancelado) VALUES(?,?) ON DUPLICATE KEY UPDATE cancelado=VALUES(cancelado)',
                    [$id, (int) !empty($datos['cancelado'])],
                );
                avisarParticipantes(
                    $id,
                    !empty($datos['cancelado'])
                        ? 'El evento fue cancelado: ' . $e['titulo']
                        : 'El evento volvió a estar activo: ' . $e['titulo'],
                    !empty($datos['cancelado']) ? 'cancelacion' : 'cambios',
                );
                break;
            case 'responder-equipo':
                responderEquipo($id, $datos);
                break;
            case 'quitar-colaborador':
            case 'colaborador':
            case 'permisos-colaborador':
            case 'suspender-colaborador':
            case 'cancelar-invitacion':
                cambiarEquipo($id, $accion, $datos);
                $respuesta += panelEquipo($id);
                break;
            case 'cupon':
            case 'editar-cupon':
            case 'pausar-cupon':
                gestionarCupon($id, $accion, $datos);
                $respuesta['cupones'] = cuponesEvento($id, date('Y-m-d H:i:s'));
                break;
            case 'entrada':
                emitirEntrada($id, $uid, $datos);
                $respuesta['mensaje'] = 'Entrada guardada. No se efectuó ningún cobro.';
                break;
            case 'validar-entrada':
                $pdo->beginTransaction();
                $respuesta['titular'] = validarEntrada($id, texto($datos['token'] ?? '', 200));
                $pdo->commit();
                $respuesta['mensaje'] = 'Entrada validada. No podrá usarse nuevamente.';
                break;
            case 'guardar-evento':
            case 'duplicar':
                require __DIR__ . '/guardar-evento.php';
                break;
            default:
                throw new RuntimeException('Acción no encontrada.', 404);
        }
    }
    echo json_encode($respuesta, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($imagenNueva !== null && !$imagenConfirmada) {
        $rutaImagen = dirname(__DIR__, 2) . '/' . $imagenNueva;
        if (is_file($rutaImagen) && !unlink($rutaImagen)) {
            error_log('iVento: no se pudo retirar la imagen de una operación fallida.');
        }
    }
    $codigo =
        $error instanceof RuntimeException && $error->getCode() >= 400 && $error->getCode() < 500
            ? $error->getCode()
            : 500;
    http_response_code($codigo);
    if ($codigo === 500) {
        error_log((string) $error);
    }
    $fallo = [
        'error' =>
            $codigo === 500
                ? 'No pudimos guardar o cargar los datos. Intentá nuevamente.'
                : $error->getMessage(),
    ];
    if (($accion ?? '') === 'validar-entrada') {
        $fallo['usada'] = $error instanceof EntradaUtilizada;
    }
    echo json_encode($fallo, JSON_UNESCAPED_UNICODE);
}
