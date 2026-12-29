<?php
if (!isset($problema)) { http_response_code(404); exit; }
campoAcceso('password','contrasena',$recuperacion?'Nueva contraseña':'Contraseña','llave','password','new-password','',$problema('contrasena'));
?>
<div class="iv-sec-strength" id="fuerza">
    <div class="flex justify-between gap-2"><span>Fortaleza estimada</span><strong id="nivel-clave">Sin evaluar</strong></div>
    <progress id="barra-clave" value="0" max="4" aria-label="Fortaleza estimada"></progress>
    <ul id="reglas-clave">
        <li>Al menos 6 caracteres</li><li>Una mayúscula y una minúscula</li>
        <li>Un número o un símbolo de !@#$%^&amp;*</li><li>Máximo de 72 bytes</li>
    </ul>
</div>
<?php campoAcceso('confirm_password','confirmar','Confirmar contraseña','llave','password','new-password','',$problema('confirmar')); ?>
<small id="coincidencia" role="status"></small>
