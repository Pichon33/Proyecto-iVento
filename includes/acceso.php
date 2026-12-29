<?php
require_once __DIR__.'/config.php';
require_once dirname(__DIR__).'/src/models/seguridad.php';
header('Cache-Control: no-store');

// Solo se admite un identificador. Nunca redirigir a una URL recibida del cliente.
function eventoAcceso(): int {
    $dato = $_GET['evento'] ?? null;
    return is_string($dato) ? (int)filter_var($dato,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]) : 0;
}
function rutaAcceso(string $pagina, int $evento): string {
    return 'index.php?ruta='.$pagina.($evento>0?'&evento='.$evento:'');
}
function destinoAcceso(int $evento): string {
    return $evento>0 ? 'index.php?ruta=evento&id='.$evento : 'index.php?ruta=home';
}
function escAcceso($valor): string {
    return htmlspecialchars((string)$valor,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
}
function correoAcceso(string $correo): string {
    [$nombre,$dominio]=explode('@',$correo,2)+[1=>''];
    return mb_substr($nombre,0,1).'***@'.$dominio;
}
function campoAcceso(string $campo, string $id, string $titulo, string $icono, string $tipo, string $autocompletar, string $valor='', string $error=''): void {
    $clave=$tipo==='password';
    $ayuda=$id==='confirmar'?' coincidencia':($autocompletar==='new-password'?' reglas-clave':'');
    ?>
    <div class="iv-access-field">
        <div class="iv-access-label">
            <label for="<?= $id ?>"><?= $titulo ?></label>
            <?php if ($autocompletar==='current-password'): ?>
                <a class="iv-sec-link" href="<?= escAcceso(rutaAcceso('recuperar',eventoAcceso())) ?>">Olvidé mi contraseña</a>
            <?php endif; ?>
        </div>
        <div class="iv-access-input">
            <?= iconoSvg($icono,'size-5') ?>
            <input class="iv-input" id="<?= $id ?>" name="<?= $campo ?>" type="<?= $tipo ?>" autocomplete="<?= $autocompletar ?>"
                required aria-describedby="error-<?= $id.$ayuda ?>" <?= $error!==''?'aria-invalid="true"':'' ?>
                <?php if (!$clave): ?>maxlength="255" value="<?= escAcceso($valor) ?>"
                    placeholder="<?= $tipo==='email'?'nombre@correo.com':'Cómo querés que te llamen' ?>"
                <?php else: ?>data-contrasena <?= $autocompletar==='new-password'?'minlength="6"':'' ?><?php endif; ?>
                <?php if ($tipo==='email'): ?>autocapitalize="none" spellcheck="false"<?php endif; ?>>
            <?php if ($clave): ?>
            <button type="button" class="iv-sec-eye" data-ojo="<?= $id ?>" aria-label="Mostrar <?= $id==='confirmar'?'confirmación':'contraseña' ?>" aria-pressed="false" hidden><?= iconoSvg('ojo') ?></button>
            <?php endif; ?>
        </div>
        <?php if ($clave): ?><small class="iv-access-caps" role="status" hidden>Bloq Mayús está activado.</small><?php endif; ?>
        <small class="iv-access-error" id="error-<?= $id ?>" role="alert" tabindex="-1"><?= escAcceso($error) ?></small>
    </div>
    <?php
}
