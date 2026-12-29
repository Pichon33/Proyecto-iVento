<?php
if (!isset($etapa)) { http_response_code(404); exit; }
$accionUrl=escAcceso($recuperarUrl);
?>
<?php if ($etapa==='solicitar'): ?>
    <form class="iv-access-form" id="credenciales" method="post" action="<?= $accionUrl ?>" data-acceso>
        <?= campoCsrf() ?>
        <input type="hidden" name="accion" value="solicitar">
        <?php campoAcceso('email','email','Correo electrónico','correo','email','email',$email,$problema('email')); ?>
        <p class="iv-recovery-note"><?= iconoSvg('reloj','size-5 shrink-0') ?><span>El enlace dura <strong>15 minutos</strong> y se puede usar una sola vez. Pedirlo no cambia tu contraseña.</span></p>
        <button class="iv-btn" type="submit"><?= iconoSvg('correo','size-5') ?> Enviar enlace</button>
    </form>
<?php elseif ($etapa==='enviado'): ?>
    <div class="iv-recovery-note mb-3">
        <div>
            <strong class="iv-recovery-mail"><?= escAcceso(correoAcceso($email)) ?></strong>
            <div role="status" data-resultado-acceso>Si ese correo está registrado, recibirás un enlace válido por 15 minutos. Revisá también la carpeta de spam.</div>
        </div>
    </div>
    <form method="post" action="<?= $accionUrl ?>" data-acceso>
        <?= campoCsrf() ?>
        <button class="iv-btn w-full" type="submit" name="accion" value="reenviar" data-reenviar data-espera="<?= $esperaEnvio ?>">Reenviar enlace</button>
        <noscript>Esperá 60 segundos antes de reenviar.</noscript>
        <button class="iv-sec-link mt-2 min-h-11 w-full justify-center" type="submit" name="accion" value="corregir">Corregir correo</button>
    </form>
<?php elseif ($etapa==='listo'): ?>
    <p class="iv-recovery-note mb-4"><?= iconoSvg('escudo','size-5 shrink-0') ?><span>Cerramos las sesiones anteriores. Si usabas la verificación en dos pasos, sigue activa.</span></p>
    <a class="iv-btn w-full" href="<?= $loginUrl ?>">Iniciar sesión</a>
<?php else: ?>
    <?php if ($etapa==='clave'): ?>
        <form class="iv-access-form" id="credenciales" method="post" action="<?= $accionUrl ?>" data-acceso>
            <?= campoCsrf() ?>
            <input type="hidden" name="accion" value="guardar">
            <div class="iv-recovery-time"><?= iconoSvg('reloj','size-4') ?> El enlace vence en
                <strong id="tiempo-enlace" role="timer" data-restante="<?= $restante ?>"><?= gmdate('i:s',$restante) ?></strong>
            </div>
            <?php require __DIR__.'/claveNueva.php'; ?>
            <p class="iv-muted m-0 text-sm">Se cerrarán tus sesiones anteriores. Si activaste los dos pasos, seguirás usando tu código al ingresar.</p>
            <button class="iv-btn" type="submit">Guardar nueva contraseña</button>
        </form>
    <?php endif; ?>
    <form method="post" action="<?= $accionUrl ?>" data-acceso>
        <?= campoCsrf() ?>
        <button id="pedir-enlace" class="<?= $etapa==='clave'?'iv-sec-link mt-2 min-h-11 justify-center':'iv-btn' ?> w-full" type="submit" name="accion" value="cancelar">Solicitar otro enlace</button>
    </form>
<?php endif; ?>
