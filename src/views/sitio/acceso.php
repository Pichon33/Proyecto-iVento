<?php
if (!isset($pantalla)) { http_response_code(404); exit; }
$registro=$pantalla==='registro';
$codigo=$pantalla==='codigo';
$nueva=$pantalla==='bienvenida';
$recuperacion=$pantalla==='recuperar';
$destino=escAcceso(destinoAcceso($evento));
$loginUrl=escAcceso(rutaAcceso('login',$evento));
$registroUrl=escAcceso(rutaAcceso('registro',$evento));
$paginaAcceso=$codigo?'login':$pantalla;
$urlBase=(isset($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off'?'https':'http').'://'.$_SERVER['HTTP_HOST'].rtrim(str_replace('\\','/',dirname($_SERVER['SCRIPT_NAME'])),'/');
$urlCanonica=escAcceso($urlBase.'/index.php?ruta='.$paginaAcceso);
$descripcion=$registro?'Creá tu cuenta gratis y descubrí eventos cerca tuyo.':'Ingresá a iVento para acceder a tus eventos, tu perfil y tus favoritos.';
if ($recuperacion) $descripcion='Recuperá el acceso a tu cuenta de iVento.';
[$titulo,$subtitulo,$bienvenidaTitulo,$bienvenidaTexto]=match($pantalla) {
    'login'=>['Iniciá sesión','Ingresá con tu correo y contraseña.','¡Qué bueno verte de nuevo!','Tus planes y tus eventos favoritos te están esperando.'],
    'registro'=>['Creá tu cuenta','Sumate gratis a iVento.','Tu próximo plan empieza acá.','Descubrí eventos, guardá tus favoritos y conectá con tu comunidad.'],
    'codigo'=>['Confirmá que sos vos','Completá el segundo paso para ingresar.','Un paso más y listo.','Tu código es personal. No lo compartas con nadie.'],
    'recuperar'=>match ($etapa) {
        'solicitar'=>['Recuperá tu cuenta','Ingresá el correo que usás en iVento.','¡No te preocupes!','Te ayudamos a recuperar tu cuenta para que vuelvas a tus planes.'],
        'enviado'=>['Revisá tu correo','Abrí el enlace para elegir una nueva contraseña.','Revisá tu bandeja de entrada.','Si pediste más de un enlace, usá el último que recibiste.'],
        'clave'=>['Elegí una nueva contraseña','Usá una frase que no uses en otras cuentas.','¡Ya falta poquito!','Guardá tu nueva contraseña y volvé a ingresar a iVento.'],
        'invalido'=>['Este enlace ya no funciona','Puede haber vencido, haberse usado o estar incompleto.','¿Se terminó el tiempo?','Podés solicitar otro enlace para continuar.'],
        'listo'=>['¡Contraseña actualizada!','Ya podés iniciar sesión con tu nueva contraseña.','¡Todo listo!','Volvamos a tus planes.']
    },
    'bienvenida'=>match($paso) {
        1=>['Elegí tu ciudad','Te mostramos primero los eventos de tu zona.','¡Te damos la bienvenida!','Tu cuenta ya está lista. Ahora podés personalizar tus recomendaciones.'],
        2=>['¿Qué te interesa?','Elegí las categorías que más te gustan.','Hay planes para todos los gustos.','Con tus preferencias, Bruno puede recomendarte eventos para vos.'],
        3=>['¡Todo listo!','Podés cambiar tus preferencias cuando quieras desde Editar perfil.','Nos vemos en tu próximo plan.','Explorá eventos y guardá los que te interesen.']
    }
};
$tituloPestana=match ($pantalla) {
    'registro'=>'Registro','bienvenida'=>'Bienvenida','codigo'=>'Verificación','recuperar'=>'Recuperación',default=>'Ingresar'
};
$problema=static fn($campo)=>$errorCampo===$campo?$error:'';
?>
<!DOCTYPE html>
<html lang="es" class="motion-reduce:scroll-auto">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <?= pestanaHtml($tituloPestana) ?>
    <meta name="description" content="<?= $descripcion ?>">
    <meta name="robots" content="<?= $codigo||$nueva||$recuperacion?'noindex, nofollow':'index, follow' ?>">
    <link rel="canonical" href="<?= $urlCanonica ?>">
    <meta property="og:type" content="website">
    <meta property="og:title" content="<?= $tituloPestana ?> | iVento">
    <meta property="og:description" content="<?= $descripcion ?>">
    <meta property="og:image" content="<?= escAcceso($urlBase.'/public/img/ivento-horizontal.png') ?>">
    <meta property="og:url" content="<?= $urlCanonica ?>">
    <meta property="og:locale" content="es_UY">
    <link rel="stylesheet" href="public/css/styles.css">
    <link rel="stylesheet" href="public/css/tailwind.css?v=<?= filemtime(dirname(__DIR__,3).'/public/css/tailwind.css') ?>">
    <script src="public/js/tema.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/tema.js') ?>"></script>
</head>
<body class="iv-app iv-access" data-pagina="<?= $paginaAcceso ?>">
<a class="enlace-saltar" href="#contenido">Ir al contenido</a>
<header class="iv-header">
    <div class="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:min-h-18 sm:px-6">
        <a href="index.php?ruta=home" aria-label="iVento, inicio"><img src="public/img/ivento-horizontal.png" alt="iVento" class="h-11 w-32 object-contain sm:w-36"></a>
        <?php if ($codigo): ?>
            <form method="post" action="<?= $loginUrl ?>" data-acceso><?= campoCsrf() ?><button class="iv-nav-link" type="submit" name="accion" value="cancelar"><?= iconoSvg('volver') ?> Volver al ingreso</button></form>
        <?php elseif ($recuperacion && $etapa!=='listo'): ?>
            <a class="iv-nav-link" href="<?= $loginUrl ?>"><?= iconoSvg('volver') ?> Volver al ingreso</a>
        <?php elseif ($nueva || $recuperacion): ?>
            <a class="iv-nav-link" href="index.php?ruta=home"><?= iconoSvg('brujula') ?> Inicio</a>
        <?php else: ?>
            <a class="iv-nav-link" href="<?= $destino ?>"><?= iconoSvg('volver') ?> <?= $evento?'Volver al evento':'Volver' ?></a>
        <?php endif; ?>
    </div>
</header>
<main id="contenido" tabindex="-1">
    <div class="iv-access-wrap">
        <div class="iv-access-card">
            <aside class="iv-access-side" aria-label="Bruno te da la bienvenida">
                <div class="iv-access-art">
                    <span><?= iconoSvg('calendario') ?></span>
                    <span><?= iconoSvg('entrada') ?></span>
                    <span><?= iconoSvg('musica') ?></span>
                    <img src="public/img/bruno.webp" width="320" height="320" alt="Bruno, la mascota de iVento">
                </div>
                <h2><?= $bienvenidaTitulo ?></h2>
                <p><?= $bienvenidaTexto ?></p>
            </aside>
            <section class="iv-access-body" aria-labelledby="titulo-acceso">
                <?php if ($nueva || $recuperacion): ?>
                    <?php $pasos=$nueva?[1=>'Ciudad',2=>'Intereses',3=>'Listo']:[1=>'Correo',2=>'Verificación',3=>'Nueva contraseña']; ?>
                    <ol class="iv-sec-steps" aria-label="<?= $nueva?'Configuración inicial':'Recuperación de contraseña' ?>">
                        <?php foreach ($pasos as $i=>$etiqueta): ?>
                        <li <?= $i===$paso?'aria-current="step"':'' ?>><span><?= $i<$paso?iconoSvg('check','size-4'):$i ?></span><?= $etiqueta ?></li>
                        <?php endforeach; ?>
                    </ol>
                <?php endif; ?>
                <div class="iv-access-heading">
                    <div>
                        <?php if ($codigo): ?><span class="iv-sec-badge mb-2" data-tono="violeta"><?= iconoSvg('escudo','size-4') ?>Verificación en dos pasos</span><?php endif; ?>
                        <?php if ($recuperacion && in_array($etapa,['enviado','invalido','listo','clave'],true)): ?>
                            <span class="iv-recovery-icon" data-estado="<?= $etapa==='clave'?'invalido':$etapa ?>" <?= $etapa==='clave'?'hidden':'' ?>><?= iconoSvg(match($etapa){'enviado'=>'correo','listo'=>'check',default=>'reloj'},'size-6') ?></span>
                        <?php endif; ?>
                        <h1 id="titulo-acceso"><?= $titulo ?></h1>
                        <p class="iv-muted"><?= $subtitulo ?></p>
                    </div>
                    <img class="md:hidden" src="public/img/bruno.webp" width="80" height="80" alt="Bruno">
                </div>
                <?php if ($mensaje!==''): ?>
                    <div class="iv-feedback iv-feedback-ok mb-4" role="status" data-resultado-acceso tabindex="-1"><?= escAcceso($mensaje) ?></div>
                <?php endif; ?>
                <?php if ($error!=='' && !$errorCampo): ?>
                    <div class="iv-feedback iv-feedback-error mb-4" role="alert" id="error-formulario" tabindex="-1"><?= escAcceso($error) ?></div>
                <?php endif; ?>
                <?php if ($codigo): ?>
                    <form class="iv-access-form" method="post" action="<?= $loginUrl ?>" data-acceso>
                        <?= campoCsrf() ?>
                        <input type="hidden" name="accion" value="confirmar">
                        <p class="iv-muted m-0 break-words text-sm"><?= $restante?'Revisá tu correo en':'Podés solicitar otro código para' ?> <strong><?= escAcceso(correoAcceso($op['correo'])) ?></strong>.</p>
                        <div>
                            <label class="iv-label mb-2" for="codigo" id="etiqueta-codigo">Código de seguridad</label>
                            <div id="casillas-codigo"><input class="iv-input font-mono" name="codigo" id="codigo" type="text" inputmode="numeric" spellcheck="false" autocomplete="one-time-code" maxlength="29" required autofocus aria-describedby="error-codigo"></div>
                            <small class="iv-access-error" id="error-codigo" role="alert" tabindex="-1"><?= escAcceso($problema('codigo')) ?></small>
                            <?php if ($venceCodigo): ?>
                            <p id="tiempo-codigo" class="iv-muted mb-0 mt-2 text-center text-xs" data-restante="<?= $restante ?>"><?= $restante?'El código vence en '.gmdate('i:s',$restante).'.':'El código venció. Solicitá uno nuevo.' ?></p>
                            <?php endif; ?>
                            <noscript>También podés pegar uno de tus códigos de recuperación.</noscript>
                        </div>
                        <button class="iv-btn" type="submit">Verificar e ingresar</button>
                    </form>
                    <form method="post" class="mt-2" action="<?= $loginUrl ?>" data-acceso>
                        <?= campoCsrf() ?>
                        <button class="iv-btn-light w-full" type="submit" name="accion" value="reenviar" data-reenviar data-espera="<?= $esperaEnvio ?>">Reenviar código</button>
                    </form>
                    <button class="iv-sec-link mt-2 min-h-11 w-full justify-center" id="alternar-codigo" type="button" hidden>Usar un código de recuperación</button>
                <?php elseif ($nueva): ?>
                    <?php require __DIR__.'/pasosBienvenida.php'; ?>
                <?php elseif ($recuperacion): ?>
                    <?php require __DIR__.'/pasosRecuperacion.php'; ?>
                <?php else: ?>
                    <form class="iv-access-form" method="post" action="<?= $registro?$registroUrl:$loginUrl ?>" data-acceso id="credenciales">
                        <?= campoCsrf() ?>
                        <?php if ($registro) campoAcceso('username','usuario','Nombre de usuario','persona','text','nickname',$usuario,$problema('usuario')); ?>
                        <?php campoAcceso('email','email','Correo electrónico','correo','email',$registro?'email':'username',$email,$problema('email')); ?>
                        <?php if ($registro): ?>
                            <?php require __DIR__.'/claveNueva.php'; ?>
                        <?php else: ?>
                            <?php campoAcceso('password','contrasena','Contraseña','llave','password','current-password','',$problema('contrasena')); ?>
                        <?php endif; ?>
                        <button class="iv-btn w-full" type="submit"><?= $registro?'Crear cuenta':'Iniciar sesión' ?></button>
                    </form>
                    <div class="iv-access-switch">
                        <?php if ($registro): ?>
                            ¿Ya tenés cuenta? <a href="<?= $loginUrl ?>">Iniciá sesión</a>
                        <?php else: ?>
                            ¿No tenés cuenta? <a href="<?= $registroUrl ?>">Creá tu cuenta</a>
                        <?php endif; ?>
                    </div>
                <?php endif; ?>
            </section>
        </div>
        <?php if ($registro || $pantalla==='login'): ?>
        <a href="<?= $destino ?>" class="iv-access-guest"><?= iconoSvg('brujula','size-4') ?> Continuar como visitante</a>
        <?php endif; ?>
    </div>
</main>
<?php require dirname(__DIR__,3).'/includes/pie.php'; ?>
<?php foreach (['categorias','campos-acceso','acceso','envio-formularios'] as $script): ?>
<script src="public/js/<?= $script ?>.js?v=<?= filemtime(dirname(__DIR__,3).'/public/js/'.$script.'.js') ?>"></script>
<?php endforeach; ?>
</body>
</html>
