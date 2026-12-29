<?php
session_start();
require_once dirname(__DIR__,3).'/includes/config.php';
require_once dirname(__DIR__,3).'/src/models/seguridad.php';
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
if (empty($_SESSION['user_id'])) { header('Location: index.php?ruta=login'); exit; }
$id=(int)$_SESSION['user_id'];
$error=''; $mensaje=$_SESSION['aviso_seguridad']??''; $codigos=[]; $accion='';
unset($_SESSION['aviso_seguridad']);
$seccion=['clave'=>'clave','activar'=>'dos-pasos','desactivar'=>'dos-pasos','verificar'=>'correo','recuperacion'=>'recuperacion',
    'cerrar'=>'sesiones','cerrar_todas'=>'sesiones','desbloquear'=>'bloqueados'];
$acciones=['verificar'=>'Verificar correo','activar'=>'Activar dos pasos',
    'desactivar'=>'Desactivar dos pasos','recuperacion'=>'Renovar códigos de recuperación'];
if ($_SERVER['REQUEST_METHOD']==='POST') {
    try {
        if (!csrfValido($_POST['csrf']??null)) {
            http_response_code(403); throw new RuntimeException('La sesión cambió. Recargá la página.');
        }
        $accion=datoFormulario('accion');
        if (in_array($accion,['clave','cerrar','cerrar_todas','desbloquear'],true)) {
            $_SESSION['aviso_seguridad']=gestionarCuenta($id,$accion,$_POST);
            header('Location: index.php?ruta=seguridad#'.$seccion[$accion],true,303); exit;
        } elseif ($accion==='cancelar') {
            unset($_SESSION['auth_gestion']);
            header('Location: index.php?ruta=seguridad',true,303); exit;
        } elseif ($accion==='confirmar' || $accion==='reenviar') {
            if (empty($_SESSION['auth_gestion']) || $_SESSION['auth_gestion']['usuario']!==$id) {
                throw new RuntimeException('Primero elegí una acción y confirmá tu contraseña.');
            }
            if ($accion==='reenviar') {
                seguridadEnviar($_SESSION['auth_gestion']);
                $mensaje='Enviamos un código nuevo. El anterior dejó de ser válido.';
            } else {
                $proposito=$_SESSION['auth_gestion']['proposito'];
                $resultado=seguridadConfirmar($_SESSION['auth_gestion'],datoFormulario('codigo'));
                $codigos=$resultado['codigos']; completarAcceso($resultado['cuenta'],false);
                $mensajes=['verificar'=>'Tu correo quedó verificado.', 'activar'=>'El ingreso en dos pasos está activado.',
                    'desactivar'=>'El ingreso en dos pasos quedó desactivado.', 'recuperacion'=>'Tus códigos anteriores ya no sirven. Guardá los nuevos.'];
                $mensaje=$mensajes[$proposito];
            }
        } elseif (isset($acciones[$accion])) {
            $u=seguridadContrasena($id,is_string($_POST['password']??null)?$_POST['password']:'');
            if (($u['dos_pasos'] && in_array($accion,['activar','verificar'],true)) ||
                (!$u['dos_pasos'] && in_array($accion,['desactivar','recuperacion'],true))) {
                throw new RuntimeException('Esta acción no corresponde al estado actual de la cuenta.');
            }
            $enviado=seguridadIniciar($_SESSION['auth_gestion'],$u,$accion);
            $mensaje=$enviado ? 'Enviamos un código de seis números a tu correo. Vence en 5 minutos.' :
                'Ya hay un código enviado para este paso. Usá ese mismo código; no enviamos otro.';
        } else { throw new RuntimeException('Elegí una acción válida.'); }
    } catch (PDOException $e) { $error='No pudimos guardar el cambio. Intentá nuevamente más tarde.'; }
    catch (RuntimeException $e) { $error=$e->getMessage(); }
    catch (Throwable $e) { $error='No pudimos completar la operación. Intentá nuevamente más tarde.'; }
}
$cuenta=seguridadCuenta($id);
$activo=(bool)$cuenta['dos_pasos'];
$verificado=$cuenta['correo_verificado']!==null && $cuenta['correo_verificado']===$cuenta['email'];
$disponible=correoDisponible();
$pendiente=$_SESSION['auth_gestion']??null;
if ($pendiente && ($pendiente['vence']<time() || $pendiente['usuario']!==$id)) {
    unset($_SESSION['auth_gestion']); $pendiente=null;
    $error='La operación venció. Volvé a confirmar tu contraseña para empezar.';
}
$restantes=(int)seguridadConsulta('SELECT COUNT(*) FROM RecuperacionAcceso WHERE id_usuario=?',[$id])->fetchColumn();
$esperaEnvio=$pendiente ? seguridadEsperaEnvio($id) : 0;
$venceCodigo=$pendiente && $pendiente['desafio']!=='' ? (int)seguridadConsulta('SELECT vence FROM DesafioAcceso WHERE id=? AND id_usuario=? AND usado=0',[$pendiente['desafio'],$id])->fetchColumn() : 0;
$abierta=$error!==''?($seccion[$accion]??''):'';
$esc=static fn($s)=>htmlspecialchars((string)$s,ENT_QUOTES,'UTF-8');
$fechaLocal=static fn($t)=>(new DateTimeImmutable('@'.$t))->setTimezone(new DateTimeZone('America/Montevideo'))->format('d/m/Y · H:i');
if (!$pendiente&&!$codigos) {
    $sesiones=seguridadConsulta('SELECT id,dispositivo,inicio,ultima,(vinculo=?) actual FROM SesionCuenta WHERE id_usuario=? AND version=? AND credencial=? AND ultima>=? ORDER BY actual DESC,ultima DESC',
        [vinculoCuenta(),$id,$cuenta['version'],$_SESSION['auth_credencial'],vigenciaSesion()])->fetchAll(PDO::FETCH_ASSOC);
    $actividad=seguridadConsulta('SELECT tipo,dispositivo,fecha FROM ActividadCuenta WHERE id_usuario=? ORDER BY fecha DESC,id DESC LIMIT 30',[$id])->fetchAll(PDO::FETCH_ASSOC);
    $bloqueados=seguridadConsulta("SELECT u.id_usuario,u.username FROM RelacionUsuario r JOIN Usuario u ON r.destino=u.id_usuario WHERE r.origen=? AND r.tipo='bloquear' ORDER BY u.username",[$id])->fetchAll(PDO::FETCH_ASSOC);
    $lista=[
        'correo'=>['correo','Correo electrónico',$verificado?'Verificado':'Sin verificar',$verificado?'verde':'naranja'],
        'clave'=>['llave','Contraseña','Configurada','verde'],
        'dos-pasos'=>['escudo','Verificación en dos pasos',$activo?'Activada':'Desactivada',$activo?'verde':'naranja'],
        'recuperacion'=>['codigos','Códigos de recuperación',$activo?$restantes.' disponibles':'Sin activar',$activo?($restantes>0?'verde':'naranja'):'gris'],
        'sesiones'=>['monitor','Dispositivos y sesiones',count($sesiones)===1?'1 activa':count($sesiones).' activas','azul'],
        'actividad'=>['reloj','Actividad reciente','Historial','violeta'],
        'bloqueados'=>['bloqueo','Usuarios bloqueados',count($bloqueados)?:'Ninguno','gris']
    ];
    $pasos=1+(int)$verificado+(int)$activo+(int)($activo&&$restantes>0);
    [$siguiente,$sugerencia]=!$verificado?['correo','Verificá tu correo']:
        (!$activo?['dos-pasos','Activá la verificación en dos pasos']:
            (!$restantes?['recuperacion','Renová tus códigos de recuperación']:['sesiones','Revisá tus sesiones activas']));
}
?>
<!DOCTYPE html>
<html lang="es" class="motion-reduce:scroll-auto">
<head>
    <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <?= pestanaHtml('Seguridad') ?>
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
</head>
<body class="iv-app iv-con-navegacion" data-pagina="seguridad">
<?php require dirname(__DIR__,3).'/includes/navegacion.php'; ?>
<main id="contenido" class="mx-auto w-full max-w-7xl p-4 sm:p-6" tabindex="-1">
    <header class="mb-4 flex items-center gap-3">
        <a class="iv-profile-icon" href="index.php?ruta=perfil" data-volver aria-label="Volver a mi perfil"><?= iconoSvg('volver') ?></a>
        <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Seguridad</h1>
    </header>
    <?php if ($error!==''): ?><div id="error-formulario" tabindex="-1" class="iv-feedback iv-feedback-error mb-4 scroll-mt-4" role="alert"><?= $esc($error) ?></div><?php endif; ?>
    <?php if ($mensaje!==''): ?><div data-resultado-acceso tabindex="-1" class="iv-feedback iv-feedback-ok mb-4 scroll-mt-4" role="status"><?= $esc($mensaje) ?></div><?php endif; ?>
    <?php if ($codigos || $pendiente): ?>
    <section class="iv-panel mx-auto max-w-xl">
        <?php $etapas=($pendiente['proposito']??'')==='activar'||$codigos?['Identidad','Código','Respaldo']:['Identidad','Código']; ?>
        <ol class="iv-sec-steps">
            <?php foreach ($etapas as $i=>$etapa): ?><li <?= $i===($codigos?2:1)?'aria-current="step"':'' ?>><span><?= $i+1 ?></span><?= $etapa ?></li><?php endforeach; ?>
        </ol>
        <?php if ($codigos): ?>
        <h2 class="iv-section-title">Guardá estos códigos</h2>
        <p class="iv-muted">Cada código se usa una sola vez junto con tu contraseña si no podés recibir el correo. Solo se muestran ahora. Guardalos en un lugar privado.</p>
        <ul id="mis-codigos" class="m-0 grid list-none gap-2 p-0" aria-label="Códigos de recuperación">
            <?php foreach ($codigos as $codigo): ?><li class="rounded-xl bg-violet-50 px-1 py-3 text-center font-mono text-sm text-violet-900 select-all dark:bg-iv-raised dark:text-iv-accent"><?= $esc($codigo) ?></li><?php endforeach; ?>
        </ul>
        <div class="mt-4 grid gap-2 sm:grid-cols-2" id="acciones-codigos" hidden>
            <button class="iv-btn-light" id="copiar-codigos"><?= iconoSvg('copiar') ?>Copiar códigos</button>
            <button class="iv-btn-light" id="descargar-codigos"><?= iconoSvg('descargar') ?>Descargar archivo</button>
        </div>
        <p role="status" class="iv-muted" id="estado-codigos"></p>
        <a href="index.php?ruta=seguridad" class="iv-btn w-full">Ya guardé mis códigos</a>
        <?php else: ?>
        <span class="iv-kicker">Último paso</span>
        <h2 class="iv-section-title mt-2"><?= $esc($acciones[$pendiente['proposito']]) ?></h2>
        <p class="iv-muted break-words"><?= $venceCodigo?'Ingresá el código enviado a':'Solicitá un nuevo código para' ?> <strong><?= $esc($cuenta['email']) ?></strong>.</p>
        <form method="post" class="space-y-4" data-acceso>
            <?= campoCsrf() ?><input type="hidden" name="accion" value="confirmar">
            <label class="iv-label" for="codigo" id="etiqueta-codigo">Código de seguridad</label>
            <div id="casillas-codigo"><input class="iv-input font-mono" name="codigo" id="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" maxlength="29" required autofocus></div>
            <?php if ($activo): ?><button type="button" class="iv-sec-link" id="alternar-codigo" hidden>Usar un código de recuperación</button><noscript>También podés pegar un código de recuperación.</noscript><?php endif; ?>
            <?php if ($venceCodigo): ?><p class="iv-muted text-center" id="tiempo-codigo" data-restante="<?= max(0,$venceCodigo-time()) ?>">El código vence en 5 minutos.</p><?php endif; ?>
            <button type="submit" class="iv-btn w-full">Confirmar</button>
        </form>
        <div class="mt-3 grid gap-2 sm:grid-cols-2">
            <form method="post" data-acceso><?= campoCsrf() ?><button class="iv-btn-light w-full" name="accion" value="reenviar" data-reenviar data-espera="<?= $esperaEnvio ?>">Reenviar código</button></form>
            <form method="post" data-acceso><?= campoCsrf() ?><button class="iv-btn-light w-full" name="accion" value="cancelar">Cancelar</button></form>
        </div>
        <?php endif; ?>
    </section>
    <?php else: ?>
    <div class="grid items-start gap-4 lg:grid-cols-[minmax(250px,1fr)_3fr] lg:gap-6">
        <aside class="iv-panel sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-auto p-3 lg:block">
            <nav id="nav-seguridad" aria-label="Seguridad de la cuenta">
                <a href="#resumen" class="iv-saved-link" aria-current="location"><?= iconoSvg('escudo') ?>Resumen</a>
                <?php foreach ($lista as $clave=>[$icono,$nombre]): ?>
                <a href="#<?= $clave ?>" class="iv-saved-link"><?= iconoSvg($icono) ?><?= $nombre ?></a>
                <?php endforeach; ?>
            </nav>
        </aside>
        <div class="min-w-0">
            <section class="iv-sec-summary" id="resumen">
                <div class="flex items-center gap-3">
                    <span class="iv-sec-shield"><?= iconoSvg('escudo','size-7') ?></span>
                    <div class="min-w-0">
                        <h2 class="m-0 text-lg font-bold sm:text-xl">Seguridad de tu cuenta</h2>
                        <p class="iv-muted m-0 text-sm"><?= $pasos ?> de 4 pasos completados</p>
                    </div>
                </div>
                <progress max="4" value="<?= $pasos ?>" aria-label="Configuración de la cuenta"></progress>
                <a class="iv-sec-link" href="#<?= $siguiente ?>"><?= $sugerencia ?> <?= iconoSvg('flecha','size-4 shrink-0') ?></a>
            </section>
            <?php foreach ($lista as $clave=>[$icono,$nombre,$estado,$tono]): ?>
            <?php if ($clave==='correo'||$clave==='sesiones'): ?>
            <h2 class="mt-6 mb-3 text-base font-bold sm:text-lg"><?= $clave==='correo'?'Acceso y recuperación':'Sesiones y privacidad' ?></h2>
            <?php endif; ?>
            <details class="iv-sec-card" id="<?= $clave ?>" <?= $abierta===$clave?'open':'' ?>>
                <summary>
                    <span class="iv-sec-icon"><?= iconoSvg($icono,'size-5') ?></span>
                    <strong><?= $nombre ?></strong>
                    <span class="iv-sec-badge" data-tono="<?= $tono ?>"><?= $estado ?></span>
                    <?= iconoSvg('flecha','iv-sec-chevron') ?>
                </summary>
                <div class="iv-sec-content">
                <?php if ($clave==='correo'): ?>
                    <p class="mt-0 mb-3 break-words font-semibold"><?= $esc($cuenta['email']) ?></p>
                    <?php if ($activo): ?><p class="iv-muted">Para cambiar el correo, primero desactivá la verificación en dos pasos.</p><?php endif; ?>
                    <a href="index.php?ruta=perfil/editar#correo-perfil" class="iv-sec-link">Editar mis datos <?= iconoSvg('flecha','size-4') ?></a>
                <?php elseif ($clave==='clave'): ?>
                    <form method="post" id="form-clave" data-acceso>
                        <?= campoCsrf() ?><input type="hidden" name="accion" value="clave">
                        <?php foreach (['actual'=>'Contraseña actual','nueva'=>'Nueva contraseña','repetir'=>'Repetí la nueva contraseña'] as $campo=>$texto): ?>
                        <div>
                            <label class="iv-label" for="<?= $campo ?>"><?= $texto ?></label>
                            <div class="relative">
                                <input class="iv-input pr-12" name="<?= $campo ?>" id="<?= $campo ?>" type="password" autocomplete="<?= $campo==='actual'?'current':'new' ?>-password" required>
                                <button type="button" class="iv-sec-eye" data-ojo="<?= $campo ?>" aria-label="Mostrar u ocultar <?= $campo==='repetir'?'confirmación':mb_strtolower($texto) ?>" aria-pressed="false" hidden><?= iconoSvg('ojo') ?></button>
                            </div>
                        </div>
                        <?php if ($campo==='nueva'): ?>
                        <div class="iv-sec-strength">
                            <div class="flex justify-between gap-2"><span>Fortaleza estimada</span><strong id="nivel-clave">Sin evaluar</strong></div>
                            <progress id="barra-clave" value="0" max="4" aria-label="Fortaleza estimada"></progress>
                            <ul id="reglas-clave">
                                <li>Al menos 6 caracteres</li><li>Una mayúscula y una minúscula</li>
                                <li>Un número o un símbolo de !@#$%^&amp;*</li><li>Máximo de 72 bytes</li>
                            </ul>
                        </div>
                        <?php endif; endforeach; ?>
                        <p class="iv-muted" role="status" id="coincidencia"></p>
                        <div class="iv-sec-keep">
                            <label class="flex min-h-11 items-center gap-2"><input type="checkbox" name="mantener" value="1">Mantener abiertas las demás sesiones</label>
                            <p class="iv-muted m-0 text-xs">Si dejás esta opción sin marcar, solo seguirá abierta esta sesión.</p>
                        </div>
                        <button class="iv-btn w-full justify-self-start sm:w-auto" type="submit">Cambiar contraseña</button>
                    </form>
                <?php elseif ($clave==='dos-pasos'): ?>
                    <p class="iv-muted mt-0"><?= $activo?'Al ingresar te pediremos tu contraseña y un código por correo.':'Sumá un código por correo a tu contraseña. Al activar esta opción también verificamos tu dirección.' ?></p>
                    <?php if (!$activo): ?><ol class="iv-sec-steps"><li aria-current="step"><span>1</span>Identidad</li><li><span>2</span>Código</li><li><span>3</span>Respaldo</li></ol><?php endif; ?>
                <?php elseif ($clave==='recuperacion'): ?>
                    <?php if ($activo): ?>
                    <p class="iv-muted mt-0">Te quedan <?= $restantes ?> de 8 códigos. Solo se muestran al generarlos. Si los renovás, todos los anteriores dejarán de funcionar.</p>
                    <?php else: ?>
                    <p class="iv-muted mt-0">Al activar los dos pasos vas a recibir ocho códigos de un solo uso para ingresar cuando no puedas acceder al correo.</p>
                    <a href="#dos-pasos" class="iv-sec-link">Configurar dos pasos <?= iconoSvg('flecha','size-4') ?></a>
                    <?php endif; ?>
                <?php elseif ($clave==='sesiones'): ?>
                    <p class="iv-muted mt-0">El navegador y el sistema son aproximados. Cada sesión se identifica por separado.</p>
                    <?php foreach ($sesiones as $fila): ?>
                    <div class="iv-sec-row">
                        <?= iconoSvg(preg_match('/Android|iPhone|iPad/',$fila['dispositivo'])?'movil':'monitor','size-5 shrink-0') ?>
                        <div class="min-w-0 flex-1">
                            <strong><?= $esc($fila['dispositivo']) ?></strong>
                            <small><?= $fila['actual']?'Este dispositivo · Activo ahora':'Última actividad · '.$fechaLocal($fila['ultima']) ?></small>
                            <small>Inicio · <?= $fechaLocal($fila['inicio']) ?></small>
                        </div>
                        <?php if (!$fila['actual']): ?>
                        <form method="post" data-confirmar="Se cerrará la sesión de <?= $esc($fila['dispositivo']) ?>.">
                            <?= campoCsrf() ?><input type="hidden" name="destino" value="<?= (int)$fila['id'] ?>">
                            <button class="iv-btn-light" name="accion" value="cerrar">Cerrar sesión</button>
                        </form>
                        <?php endif; ?>
                    </div>
                    <?php endforeach; ?>
                    <form method="post" class="mt-3" data-confirmar="Los demás dispositivos tendrán que volver a iniciar sesión. Este seguirá conectado.">
                        <?= campoCsrf() ?><button class="iv-btn-light w-full sm:w-auto" name="accion" value="cerrar_todas">Cerrar las demás sesiones</button>
                    </form>
                <?php elseif ($clave==='actividad'): ?>
                    <p class="iv-muted mt-0">Últimos 30 movimientos registrados · Hora de Uruguay</p>
                    <?php if (!$actividad): ?><p class="iv-muted">Todavía no hay movimientos registrados.</p><?php endif; ?>
                    <?php foreach ($actividad as $fila):
                        [$evento,$simbolo,$color]=ACTIVIDADES_CUENTA[$fila['tipo']]??['Actividad de cuenta','escudo','gris']; ?>
                    <div class="iv-sec-row">
                        <span class="iv-sec-badge" data-tono="<?= $color ?>"><?= iconoSvg($simbolo,'size-4') ?></span>
                        <div class="min-w-0 flex-1"><strong><?= $evento ?></strong><small><?= $esc($fila['dispositivo']) ?> · <?= $fechaLocal($fila['fecha']) ?></small></div>
                    </div>
                    <?php endforeach; ?>
                <?php elseif ($clave==='bloqueados'): ?>
                    <?php if (!$bloqueados): ?><p class="iv-muted m-0">No tenés usuarios bloqueados.</p><?php endif; ?>
                    <?php foreach ($bloqueados as $persona): ?>
                    <form method="post" class="iv-sec-row" data-confirmar="¿Querés desbloquear a <?= $esc($persona['username']) ?>?">
                        <?= campoCsrf() ?><input type="hidden" name="destino" value="<?= (int)$persona['id_usuario'] ?>">
                        <?= iconoSvg('persona','size-5 shrink-0') ?><strong class="min-w-0 flex-1 break-words"><?= $esc($persona['username']) ?></strong>
                        <button class="iv-btn-light" name="accion" value="desbloquear">Desbloquear</button>
                    </form>
                    <?php endforeach; ?>
                <?php endif; ?>
                <?php $proposito=match($clave) {
                    'correo'=>!$verificado&&!$activo?'verificar':null,
                    'dos-pasos'=>$activo?'desactivar':'activar',
                    'recuperacion'=>$activo?'recuperacion':null,
                    default=>null
                };
                if ($proposito): ?>
                    <?php if (!$disponible): ?><p class="iv-feedback text-sm" role="status">El envío de códigos todavía no está disponible.<?= $activo?' Podés usar un código de recuperación.':'' ?></p><?php endif; ?>
                    <?php if ($disponible||$activo): ?>
                    <form method="post" class="mt-3 space-y-3" data-acceso>
                        <?= campoCsrf() ?>
                        <label class="iv-label">Confirmá tu contraseña actual
                            <input class="iv-input" name="password" type="password" autocomplete="current-password" required>
                        </label>
                        <button class="iv-btn w-full sm:w-auto" name="accion" value="<?= $proposito ?>"><?= $acciones[$proposito] ?></button>
                    </form>
                    <?php endif; ?>
                <?php endif; ?>
                </div>
            </details>
            <?php endforeach; ?>
            <p class="iv-muted mt-5 text-center text-xs">iVento nunca te pedirá códigos por mensajes o llamadas.</p>
        </div>
    </div>
    <?php endif; ?>
</main>
<dialog id="confirmacion-cuenta" class="iv-dialog" aria-labelledby="titulo-confirmacion">
    <h2 id="titulo-confirmacion" class="iv-section-title">Confirmar acción</h2>
    <p class="iv-muted break-words"></p>
    <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="iv-btn-light" autofocus>Cancelar</button>
        <button type="button" class="iv-btn">Confirmar</button>
    </div>
</dialog>
<?php $mostrarNavegacionInferior=true; $pagina='perfil'; require dirname(__DIR__,3).'/includes/pie.php'; ?>
<script src="public/js/envio-formularios.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/envio-formularios.js') ?>"></script>
<script src="public/js/campos-acceso.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/campos-acceso.js') ?>"></script>
<script src="public/js/seguridad.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/seguridad.js') ?>"></script>
</body>
</html>
