<?php
require_once dirname(__DIR__, 3) . '/src/models/eventos.php';
require_once dirname(__DIR__, 3) . '/src/models/seguridad.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: index.php?ruta=login');
    exit;
}

$idUsuario = (int) $_SESSION['user_id'];

$consultaPerfil = $pdo->prepare(
    'SELECT u.username, u.email, u.rol, p.ubicacion, p.avatar, p.telefono, COALESCE(x.bio, \'\') bio, COALESCE(x.intereses, \'\') intereses
     FROM Usuario u
     LEFT JOIN PerfilUsuario p ON u.id_usuario = p.id_usuario
     LEFT JOIN PerfilExtra x ON x.id_usuario = u.id_usuario
     WHERE u.id_usuario = ?'
);
$consultaPerfil->execute([$idUsuario]);
$perfil = $consultaPerfil->fetch(PDO::FETCH_ASSOC);

if (!$perfil) {
    session_destroy();
    header('Location: index.php?ruta=login');
    exit;
}

$privacidad = privacidadPerfil($idUsuario);
$intereses = array_values(array_filter(array_map('trim',explode(',', $perfil['intereses'])), 'strlen'));
$opcionesIntereses = [];
$categorias = consulta('SELECT DISTINCT nombre FROM Categoria ORDER BY nombre')->fetchAll(PDO::FETCH_COLUMN);
foreach (array_merge($intereses, str_replace(',', ' ', $categorias)) as $opcion) {
    $opcion = trim($opcion);
    if ($opcion !== '') { $opcionesIntereses[mb_strtolower($opcion)] ??= $opcion; }
}

$mensaje = $_SESSION['perfil_guardado'] ?? '';
unset($_SESSION['perfil_guardado']);
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!csrfValido($_POST['csrf'] ?? null)) {
        http_response_code(403);
        exit('La sesión cambió. Recargá la página e intentá nuevamente.');
    }
    $nombre = datoFormulario('nombre');
    $correo = datoFormulario('correo');
    $telefono = datoFormulario('telefono');
    $ciudad = datoFormulario('ciudad');
    // Conservar una localidad anterior al editar otros datos sin asignarla como ciudad.
    $conservarUbicacion = $ciudad === 'conservar' && !empty($perfil['ubicacion'])
        && !isset(CIUDADES_PERFIL[$perfil['ubicacion']]);
    $bio = array_key_exists('bio', $_POST) ? str_replace("\r\n", "\n", datoFormulario('bio')) : $perfil['bio'];
    $gustos = $perfil['intereses'];
    $cambiosPrivacidad = $_POST['visibilidad'] ?? [];
    $validacion = '';
    if (isset($_POST['editar_intereses'])) {
        $elegidos = $_POST['gustos'] ?? [];
        if (!is_array($elegidos) || array_filter($elegidos, fn($i)=>!is_string($i) || !in_array($i, $opcionesIntereses, true))) {
            $validacion = 'Revisá los intereses elegidos.';
        } else {
            $gustos = implode(',', array_unique($elegidos));
        }
    }
    if (!is_array($cambiosPrivacidad)) {
        $validacion = 'Revisá las opciones de privacidad.';
    } else {
        foreach ($cambiosPrivacidad as $clave=>$valor) {
            if (!isset(PRIVACIDAD_INICIAL[$clave]) || !in_array($valor, ['0','1'], true)) {
                $validacion = 'Revisá las opciones de privacidad.';
            }
        }
    }
    if ((isset($_POST['bio']) && !is_string($_POST['bio'])) || mb_strlen($bio)>300 || mb_strlen($gustos)>500) {
        $validacion = 'La biografía admite hasta 300 caracteres y los intereses hasta 500.';
    }
    if ((isset($_POST['ciudad']) && !is_string($_POST['ciudad'])) || (isset($_POST['telefono']) && !is_string($_POST['telefono']))) {
        $validacion = 'Revisá la ciudad y el teléfono.';
    }
    $avatar = datoFormulario('quitar_avatar') === '1' ? null : $perfil['avatar'];
    $errorCorreo='';
    if ($correo!==$perfil['email']) {
        try {
            $seguridad=seguridadContrasena($idUsuario,is_string($_POST['password']??null)?$_POST['password']:'');
            if ($seguridad['dos_pasos']) { throw new RuntimeException('Primero desactivá los dos pasos desde Seguridad para cambiar tu correo.'); }
        } catch (PDOException $e) { $errorCorreo='No se pudo comprobar tu cuenta. Intentá nuevamente.'; }
        catch (RuntimeException $e) { $errorCorreo=$e->getMessage(); }
    }

    if ($nombre === '' || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        $error = 'Completá un nombre y un correo válido.';
    } elseif (mb_strlen($nombre) > 255 || mb_strlen($correo) > 255 || mb_strlen($telefono) > 20) {
        $error = 'El nombre y el correo admiten hasta 255 caracteres y el teléfono, hasta 20.';
    } elseif (!$conservarUbicacion && $ciudad !== '' && !isset(CIUDADES_PERFIL[$ciudad])) {
        $error = 'Seleccioná una ciudad válida del departamento de Colonia.';
    } elseif ($validacion !== '') {
        $error = $validacion;
    } elseif ($errorCorreo!=='') {
        $error = $errorCorreo;
    } else {
        if (isset($_FILES['avatar']) && $_FILES['avatar']['error'] !== UPLOAD_ERR_NO_FILE) {
            $tiposPermitidos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            $fotoTemporal = $_FILES['avatar']['tmp_name'];
            $medidas = $_FILES['avatar']['error'] === UPLOAD_ERR_OK && is_uploaded_file($fotoTemporal) ? @getimagesize($fotoTemporal) : false;
            $tipo = $medidas['mime'] ?? '';

            if (!isset($tiposPermitidos[$tipo]) || $_FILES['avatar']['size'] > 5 * 1024 * 1024 || mime_content_type($fotoTemporal) !== $tipo) {
                $error = 'La foto debe ser JPG, PNG o WEBP y pesar hasta 5 MB.';
            } else {
                $carpeta = dirname(__DIR__, 3) . '/public/img/perfiles';
                if (!is_dir($carpeta)) {
                    mkdir($carpeta, 0755, true);
                }

                $nombreArchivo = 'perfil_' . $idUsuario . '_' . bin2hex(random_bytes(12)) . '.' . $tiposPermitidos[$tipo];
                $destino = $carpeta . '/' . $nombreArchivo;

                if (move_uploaded_file($_FILES['avatar']['tmp_name'], $destino)) {
                    $avatar = 'public/img/perfiles/' . $nombreArchivo;
                } else {
                    $error = 'No se pudo guardar la foto seleccionada.';
                }
            }
        }

        if ($error === '') {
            try {
                $pdo->beginTransaction();
                seguridadCambioCorreo($idUsuario,$correo);
                $actualizarUsuario = $pdo->prepare('UPDATE Usuario SET username = ?, email = ? WHERE id_usuario = ?');
                $actualizarUsuario->execute([$nombre, $correo, $idUsuario]);

                $actualizarPerfil = $pdo->prepare(
                    'INSERT INTO PerfilUsuario (id_usuario, telefono, ubicacion, avatar)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        telefono = VALUES(telefono),
                        ubicacion = VALUES(ubicacion),
                        avatar = VALUES(avatar)'
                );
                if ($conservarUbicacion) { $ciudad = $perfil['ubicacion']; }
                $actualizarPerfil->execute([$idUsuario, $telefono, $ciudad, $avatar]);
                if (isset($_POST['bio']) || isset($_POST['editar_intereses'])) {
                    consulta('INSERT INTO PerfilExtra(id_usuario,bio,intereses) VALUES(?,?,?)
                        ON DUPLICATE KEY UPDATE bio=VALUES(bio),intereses=VALUES(intereses)', [$idUsuario, $bio, $gustos]);
                }
                if ($cambiosPrivacidad) {
                    // Un cambio de foto no debe volver a publicar datos ocultados en otra pestaña.
                    $privacidad = array_replace(privacidadPerfil($idUsuario), array_map('boolval', $cambiosPrivacidad));
                    guardarPrivacidad($idUsuario, $privacidad);
                }
                $version = (int)seguridadCuenta($idUsuario)['version'];
                $pdo->commit();

                $_SESSION['username'] = $nombre;
                $_SESSION['email'] = $correo;
                $_SESSION['ciudad'] = $ciudad;
                $_SESSION['auth_version'] = $version;
                $perfil = array_replace($perfil, ['username'=>$nombre,'email'=>$correo,'ubicacion'=>$ciudad,'avatar'=>$avatar,'telefono'=>$telefono,'bio'=>$bio,'intereses'=>$gustos]);
                $intereses = explode(',', $gustos);
                $mensaje = 'Los datos del perfil se guardaron correctamente.';
            } catch (PDOException $e) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                if (isset($destino) && is_file($destino)) { unlink($destino); }
                $error = 'No se pudieron guardar los datos. Revisá que el correo no esté siendo usado.';
            } catch (RuntimeException $e) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                if (isset($destino) && is_file($destino)) { unlink($destino); }
                $error=$e->getMessage();
            }
        }
    }
    if (($_SERVER['HTTP_ACCEPT'] ?? '') === 'application/json') {
        if ($error === '') { $_SESSION['perfil_guardado'] = $mensaje; }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok'=>$error==='', 'error'=>$error]);
        exit;
    }
}

$logros = puntosUsuario($idUsuario);
$seguidores = (int)consulta("SELECT COUNT(*) FROM RelacionUsuario WHERE destino=? AND tipo='seguir'",[$idUsuario])->fetchColumn();
$doblePaso = (bool)seguridadCuenta($idUsuario)['dos_pasos'];
$esc = static fn($valor)=>htmlspecialchars((string)$valor, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$secciones = [
    'personal'=>['persona','Información personal','Público'],
    'foto-perfil'=>['camara','Foto de perfil','Público'],
    'ubicacion'=>['pin','Ubicación','Configurable'],
    'gustos'=>['corazon','Gustos e intereses','Configurable'],
    'contacto'=>['correo','Datos de contacto','Privado'],
    'privacidad'=>['escudo','Privacidad','']
];
$inicial = mb_strtoupper(mb_substr($perfil['username'], 0, 1));
$avatarDisponible = !empty($perfil['avatar']) && is_file(dirname(__DIR__,3).'/'.$perfil['avatar']);
?>
<!DOCTYPE html>
<html lang="es" class="motion-reduce:scroll-auto">
<head>
    <meta name="robots" content="noindex, nofollow">
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <?= pestanaHtml('Editar perfil') ?>
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
</head>
<body class="iv-app iv-con-navegacion" data-pagina="editar-perfil">
<a class="enlace-saltar" href="#contenido">Ir al contenido</a>
<?php require dirname(__DIR__,3).'/includes/navegacion.php'; ?>
<main id="contenido" class="mx-auto w-full max-w-7xl p-4 sm:p-6" tabindex="-1">
    <header class="mb-4 flex items-center gap-3">
        <a class="iv-profile-icon" href="index.php?ruta=perfil" data-volver aria-label="Volver a mi perfil"><?= iconoSvg('volver') ?></a>
        <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Editar perfil</h1>
    </header>
    <?php if ($mensaje !== ''): ?><div id="perfil-guardado" class="iv-feedback iv-feedback-ok mb-4" role="status"><?= $esc($mensaje) ?></div><?php endif; ?>
    <div class="iv-edit-layout">
        <nav class="iv-panel hidden lg:block" aria-label="Secciones de edición">
            <?php foreach ($secciones as $clave=>[$icono,$titulo]): ?>
            <a class="iv-saved-link" href="#<?= $clave ?>"><?= iconoSvg($icono,'size-5 shrink-0') ?> <?= $titulo ?></a>
            <?php endforeach; ?>
        </nav>
        <aside class="iv-panel iv-edit-preview" aria-label="Vista previa">
            <h2 class="iv-section-title text-base"><?= iconoSvg('ojo','size-5') ?> Vista previa</h2>
            <div data-resumen>
                <div class="iv-edit-identity">
                    <div class="iv-profile-avatar">
                        <span data-inicial <?= $avatarDisponible ? 'hidden' : '' ?>><?= $esc($inicial) ?></span>
                        <img data-avatar <?= $avatarDisponible ? 'src="'.$esc($perfil['avatar']).'"' : 'hidden' ?> alt="Foto de perfil">
                    </div>
                    <div class="min-w-0">
                        <strong data-nombre class="block text-lg leading-tight"><?= $esc($perfil['username']) ?></strong>
                        <?php if (in_array($perfil['rol'],['Administrador','Organizador'],true)): ?>
                            <span class="iv-profile-role"><?= iconoSvg($perfil['rol']==='Administrador'?'escudo':'calendario','size-4') ?><?= $esc($perfil['rol']) ?></span>
                        <?php endif; ?>
                        <span class="iv-profile-level my-1" data-visible="puntos" hidden><?= iconoSvg('estrella','size-4') ?> Nivel <?= $logros['nivel'] ?></span>
                        <p class="iv-muted m-0 text-xs"><?= $seguidores ?> <?= $seguidores===1?'seguidor':'seguidores' ?><span data-ciudad hidden></span></p>
                    </div>
                </div>
                <p data-bio class="iv-muted mb-0 mt-3 whitespace-pre-line text-sm"><?= $esc($perfil['bio']) ?></p>
                <div data-visible="intereses" class="iv-edit-tags" hidden></div>
                <div data-visible="insignias" class="iv-edit-tags" hidden>
                    <?php foreach ($logros['insignias'] as $insignia): ?>
                    <span class="iv-sec-badge" data-tono="violeta"><?= iconoSvg('trofeo','size-4') ?> <?= $esc($insignia) ?></span>
                    <?php endforeach; ?>
                </div>
                <div class="iv-edit-counts" data-ampliado hidden>
                    <span data-visible="puntos"><?= $logros['puntos'] ?> puntos</span>
                    <span data-visible="asistencias"><?= $logros['asistencias'] ?> asistencias</span>
                </div>
                <button type="button" data-visible="seguidores" class="iv-btn mt-4 w-full" disabled hidden>Seguir</button>
            </div>
            <button id="ver-visitante" type="button" class="iv-btn-light mt-4 w-full text-sm" hidden><?= iconoSvg('ojo','size-4') ?> Ver como visitante</button>
        </aside>
        <form id="profileForm" method="post" enctype="multipart/form-data">
            <?= campoCsrf() ?>
            <div id="error-perfil" class="iv-feedback iv-feedback-error mb-3" role="alert" tabindex="-1" <?= $error===''?'hidden':'' ?>><?= $esc($error) ?></div>
            <?php foreach ($secciones as $clave=>[$icono,$titulo,$alcance]): ?>
            <details class="iv-sec-card" id="<?= $clave ?>">
                <summary>
                    <span class="iv-sec-icon"><?= iconoSvg($icono,'size-5') ?></span>
                    <span class="min-w-0"><strong><?= $titulo ?></strong><small class="iv-muted mt-1 block truncate text-xs" data-detalle></small></span>
                    <?php if ($alcance): ?><span class="iv-sec-badge" data-tono="<?= $alcance==='Público'?'verde':($alcance==='Privado'?'azul':'violeta') ?>"><?= $alcance ?></span><?php else: ?><span></span><?php endif; ?>
                    <?= iconoSvg('flecha','iv-sec-chevron') ?>
                </summary>
                <div class="iv-sec-content">
                <?php if ($clave==='personal'): ?>
                    <label class="iv-label">Nombre de usuario
                        <input class="iv-input" id="nombre-perfil" name="nombre" value="<?= $esc($perfil['username']) ?>" maxlength="255" autocomplete="nickname" required aria-describedby="error-nombre">
                    </label>
                    <small class="iv-edit-error" id="error-nombre" role="status"></small>
                    <label class="iv-label mt-4">Sobre mí
                        <textarea class="iv-input" id="bio-perfil" name="bio" rows="3" maxlength="300" placeholder="Contá qué planes te gustan…" aria-describedby="contador-bio"><?= $esc($perfil['bio']) ?></textarea>
                    </label>
                    <div id="contador-bio" class="iv-muted mt-1 text-right text-xs"></div>
                <?php elseif ($clave==='foto-perfil'): ?>
                    <input type="hidden" name="quitar_avatar" value="0">
                    <div class="flex flex-wrap items-center gap-3">
                        <div class="iv-profile-avatar">
                            <span data-inicial <?= $avatarDisponible ? 'hidden' : '' ?>><?= $esc($inicial) ?></span>
                            <img data-avatar <?= $avatarDisponible ? 'src="'.$esc($perfil['avatar']).'"' : 'hidden' ?> alt="Foto seleccionada">
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <label class="iv-btn-light cursor-pointer px-3 text-sm"><?= iconoSvg('foto','size-4') ?> Elegir foto
                                <input id="avatarInput" class="sr-only" type="file" name="avatar" accept="image/png,image/jpeg,image/webp">
                            </label>
                            <label class="iv-btn-light cursor-pointer px-3 text-sm lg:hidden"><?= iconoSvg('camara','size-4') ?> Cámara
                                <input class="sr-only" id="camara-perfil" type="file" accept="image/*" capture="user">
                            </label>
                            <button type="button" class="iv-btn-light px-3 text-sm" id="ajustar-foto" hidden>Ajustar</button>
                            <button type="button" class="iv-sec-link min-h-11 px-2" id="quitar-foto" hidden>Quitar foto</button>
                        </div>
                    </div>
                    <p class="iv-muted mb-0 text-xs">JPG, PNG o WebP. Ajustá el recorte antes de guardar. Se comprime a menos de 5 MB.</p>
                    <p class="iv-edit-error" id="error-avatar" role="alert"></p>
                <?php elseif ($clave==='ubicacion'): ?>
                    <label class="iv-label">Buscar ciudad
                        <input class="iv-input" id="buscar-ciudad" type="search" placeholder="Ciudades de Colonia" autocomplete="off">
                    </label>
                    <small class="iv-muted" role="status" id="resultado-ciudad"></small>
                    <label class="iv-label mt-3">Ciudad (opcional)
                        <select class="iv-input" name="ciudad" autocomplete="address-level2">
                            <option value="">Sin ciudad</option>
                            <?php if (!empty($perfil['ubicacion']) && !isset(CIUDADES_PERFIL[$perfil['ubicacion']])): ?>
                            <option value="conservar" data-anterior="<?= $esc($perfil['ubicacion']) ?>" selected>Conservar ubicación anterior</option>
                            <?php endif; ?>
                            <?php foreach (array_keys(CIUDADES_PERFIL) as $ciudad): ?>
                            <option <?= $perfil['ubicacion']===$ciudad?'selected':'' ?>><?= $esc($ciudad) ?></option>
                            <?php endforeach; ?>
                        </select>
                    </label>
                    <p class="iv-muted mb-0 text-sm">El mapa se centra en tu ciudad y sus eventos aparecen primero. Si no elegís ninguna, el mapa empieza en Juan Lacaze.</p>
                    <button type="button" class="iv-sec-link mt-3" data-privacidad="ciudad"></button>
                <?php elseif ($clave==='gustos'): ?>
                    <input type="hidden" name="editar_intereses" value="1">
                    <p class="iv-muted mt-0">Elegí tus categorías favoritas para encontrar planes que te interesen.</p>
                    <div class="flex flex-wrap gap-2">
                        <?php foreach ($opcionesIntereses as $opcion): ?>
                        <label class="iv-edit-interest">
                            <input class="sr-only" type="checkbox" name="gustos[]" value="<?= $esc($opcion) ?>" <?= in_array($opcion,$intereses,true)?'checked':'' ?>>
                            <?= iconoSvg('corazon','size-4 shrink-0') ?><span><?= $esc($opcion) ?></span><?= iconoSvg('check','size-4 shrink-0') ?>
                        </label>
                        <?php endforeach; ?>
                    </div>
                    <small id="error-gustos" class="iv-edit-error" role="status"></small>
                    <button type="button" class="iv-sec-link mt-3" data-privacidad="intereses"></button>
                <?php elseif ($clave==='contacto'): ?>
                    <p class="iv-muted mt-0">Solo vos podés ver tu correo y teléfono.</p>
                    <label class="iv-label">Correo electrónico
                        <input class="iv-input" type="email" id="correo-perfil" name="correo" value="<?= $esc($perfil['email']) ?>" maxlength="255" autocomplete="email" autocapitalize="none" spellcheck="false" required aria-describedby="error-correo" <?= $doblePaso?'readonly':'' ?>>
                    </label>
                    <small id="error-correo" class="iv-edit-error" role="status"></small>
                    <?php if ($doblePaso): ?>
                        <p class="iv-muted text-xs">Para cambiar tu correo, primero desactivá los dos pasos desde <a class="iv-sec-link" href="index.php?ruta=seguridad">Seguridad</a>.</p>
                    <?php else: ?>
                        <label id="confirmar-correo" class="iv-label mt-3">Contraseña actual
                            <input class="iv-input" type="password" name="password" autocomplete="current-password">
                            <span class="iv-muted text-xs font-normal">Solo para cambiar tu correo. Vas a tener que verificar la nueva dirección y se cerrarán las demás sesiones.</span>
                        </label>
                    <?php endif; ?>
                    <label class="iv-label mt-4">Teléfono (opcional)
                        <input class="iv-input" type="tel" name="telefono" value="<?= $esc($perfil['telefono'] ?? '') ?>" maxlength="20" autocomplete="tel" placeholder="Ej. 099 123 456">
                    </label>
                <?php else: ?>
                    <p class="iv-muted mt-0">Elegí qué compartís. El nombre, la presentación y la foto de perfil son públicos.</p>
                    <div id="visibilidad" data-opciones="<?= $esc(json_encode($privacidad)) ?>"></div>
                    <noscript>Para configurar la visibilidad, activá JavaScript.</noscript>
                <?php endif; ?>
                </div>
            </details>
            <?php endforeach; ?>
            <div id="acciones-perfil">
                <span class="iv-muted hidden text-sm sm:block" role="status">Cambios sin guardar</span>
                <button type="reset" class="iv-btn-light">Descartar</button>
                <button type="submit" class="iv-btn" id="saveProfile">Guardar cambios</button>
            </div>
        </form>
    </div>
    <p class="iv-muted mt-5 text-center text-xs">¿Necesitás ayuda? <a class="underline underline-offset-4" href="mailto:apexdigitaleventos@gmail.com">Contactanos</a></p>
</main>
<dialog class="iv-dialog" id="visitante" aria-labelledby="titulo-visitante">
    <form method="dialog" class="mb-4 flex items-center justify-between gap-3">
        <h2 id="titulo-visitante" class="m-0 text-lg font-bold">Así te ven los demás</h2>
        <button class="iv-profile-icon" aria-label="Cerrar vista previa"><?= iconoSvg('cerrar') ?></button>
    </form>
    <div data-publico></div>
    <p class="iv-muted mb-0 text-xs" data-aviso hidden>Esta vista incluye cambios que todavía no guardaste.</p>
</dialog>
<dialog class="iv-dialog" id="recorte" aria-labelledby="titulo-recorte">
    <form method="dialog" class="flex items-center justify-between gap-2">
        <h2 id="titulo-recorte" class="m-0 text-xl font-bold">Ajustar foto</h2>
        <button class="iv-profile-icon" aria-label="Cancelar recorte"><?= iconoSvg('cerrar') ?></button>
    </form>
    <p class="iv-muted text-sm" id="ayuda-recorte">Arrastrá la foto o usá las flechas para centrarla dentro del círculo.</p>
    <div class="iv-edit-crop">
        <canvas width="768" height="768" tabindex="0" aria-label="Encuadre de la foto" aria-describedby="ayuda-recorte"></canvas>
    </div>
    <label class="iv-label my-4">Zoom
        <input type="range" min="1" max="4" step=".01" value="1" class="h-8 w-full accent-violet-600">
    </label>
    <div class="flex flex-wrap justify-between gap-2">
        <button type="button" class="iv-btn-light" id="rotar-foto">Girar 90°</button>
        <button type="button" class="iv-btn" id="usar-foto">Usar foto</button>
    </div>
    <p class="iv-edit-error" role="alert"></p>
</dialog>
<?php $mostrarNavegacionInferior = true; $pagina = 'perfil'; require dirname(__DIR__,3).'/includes/pie.php'; ?>
<?php foreach (['categorias','configuracion-perfil','foto-perfil','editar-perfil'] as $script): ?>
    <script src="public/js/<?= $script ?>.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/'.$script.'.js') ?>"></script>
<?php endforeach; ?>
</body>
</html>
