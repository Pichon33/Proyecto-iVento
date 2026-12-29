<?php if (!isset($paso)) { http_response_code(404); exit; } ?>
<form method="post" class="iv-access-form" data-acceso id="preferencias-iniciales">
    <?= campoCsrf() ?>
    <?php if ($paso===1): ?>
        <label class="iv-label">Ciudad de Colonia (opcional)
            <select name="ciudad" class="iv-input" autocomplete="address-level2">
                <option value="">Sin ciudad</option>
                <?php foreach (array_keys(CIUDADES_PERFIL) as $localidad): ?>
                <option <?= $ciudad===$localidad?'selected':'' ?>><?= escAcceso($localidad) ?></option>
                <?php endforeach; ?>
            </select>
        </label>
        <p class="iv-muted m-0 text-xs">El mapa se abrirá en esa ciudad. Si dejás el campo vacío, empezará en Juan Lacaze.</p>
        <button class="iv-btn" type="submit" name="accion" value="ciudad">Continuar</button>
    <?php elseif ($paso===2): ?>
        <div class="iv-welcome-interests" role="group" aria-label="Categorías favoritas">
            <?php foreach ($opciones as $opcion): ?>
            <label class="iv-edit-interest">
                <input class="sr-only" type="checkbox" name="gustos[]" value="<?= escAcceso($opcion) ?>" <?= in_array($opcion,$marcados,true)?'checked':'' ?>>
                <?= iconoSvg('corazon','size-4 shrink-0') ?><span><?= escAcceso($opcion) ?></span><?= iconoSvg('check','size-4 shrink-0') ?>
            </label>
            <?php endforeach; ?>
            <?php if (!$opciones): ?><p class="iv-muted">Todavía no hay categorías. Podés continuar sin elegir intereses.</p><?php endif; ?>
        </div>
        <small id="estado-gustos" class="iv-muted text-xs" role="status">Opcional. Podés continuar sin elegir intereses.</small>
        <div class="flex gap-2">
            <a href="index.php?ruta=bienvenida" class="iv-btn-light">Atrás</a>
            <button type="submit" class="iv-btn flex-1 px-2" name="accion" value="guardar">Guardar y continuar</button>
        </div>
    <?php else: ?>
        <div class="iv-feedback iv-feedback-ok" role="status">Tu cuenta está lista para usar.</div>
        <button type="submit" class="iv-btn" name="accion" value="terminar"><?= $evento?'Volver al evento':'Ir al inicio' ?></button>
    <?php endif; ?>
    <?php if ($paso!==3): ?>
        <button type="submit" name="accion" value="omitir" class="iv-sec-link min-h-11 justify-center" formnovalidate>Omitir por ahora</button>
    <?php endif; ?>
</form>
