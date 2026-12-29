'use strict';

const ajustesPrivacidad = [
    ['ciudad', 'Mostrar mi ciudad', 'Se muestra la ciudad que elegiste en tu perfil.'],
    ['intereses', 'Mostrar mis intereses', 'Quienes visiten tu perfil verán tus categorías favoritas.'],
    [
        'insignias',
        'Mostrar mis insignias',
        'Se ven las insignias obtenidas, sin el progreso de las pendientes.',
    ],
    [
        'puntos',
        'Mostrar mi nivel y puntos',
        'Muestra el total en tu perfil y en el ranking. El desglose queda privado.',
    ],
    [
        'fotos',
        'Mostrar mis fotos públicas',
        'Permite ver tus fotos en el perfil y en las galerías de eventos a los que se tenga acceso.',
    ],
    ['asistencias', 'Mostrar cantidad de asistencias', 'Solo se comparte el total, sin fechas ni lugares.'],
    ['ranking', 'Aparecer en el ranking', 'Podés figurar en la clasificación aunque ocultes tus puntos.'],
    ['seguidores', 'Permitir que me sigan', 'Si lo desactivás, mantenés a tus seguidores actuales.'],
];
const ajustesAvisos = [
    ['comentarios', 'Comentarios'],
    ['recordatorios', 'Recordatorios'],
    ['cambios', 'Cambios de eventos'],
    ['social', 'Actividad social'],
    ['correo', 'Preparar avisos por correo', 'Los correos quedan pendientes hasta configurar el envío.'],
];

function opcionesCuenta(opciones, valores) {
    return opciones
        .map(
            ([clave, titulo, ayuda]) => `<label class="iv-setting">
        <span><strong>${titulo}</strong>${ayuda ? `<small>${ayuda}</small>` : ''}</span>
        <input type="checkbox" role="switch" name="${clave}" aria-label="${titulo}" ${Number(valores[clave]) ? 'checked' : ''}>
    </label>`
        )
        .join('');
}

function panelConfiguracion(d, seccion = 'menu') {
    const apartados = [
        ['vista', 'ojo', 'Ver como visitante', ruta('perfil') + '&vista=visitante'],
        ['privacidad', 'escudo', 'Privacidad y visibilidad'],
        ['preferencias', 'aviso', 'Notificaciones'],
        ['seguridad', 'engranaje', 'Seguridad y acceso', ruta('seguridad')],
        ['bloqueados', 'bloqueo', 'Usuarios bloqueados'],
    ];
    const titulo = apartados.find(([clave]) => clave === seccion)?.[2] || 'Configuración';
    let html = '';
    if (seccion === 'menu') {
        html = apartados
            .map(([clave, simbolo, nombre, href]) => {
                const fila = `${icono(simbolo)}<span><strong>${nombre}</strong></span>${icono('flecha', 'size-4')}`;
                return href
                    ? `<a class="iv-profile-row" href="${href}">${fila}</a>`
                    : `<button class="iv-profile-row w-full cursor-pointer border-0 bg-transparent text-left" type="button" data-apartado="${clave}">${fila}</button>`;
            })
            .join('');
    } else if (seccion === 'bloqueados') {
        html =
            d.bloqueados
                .map(
                    (
                        u
                    ) => `<div class="iv-setting"><strong class="min-w-0 break-words">${seguro(u.username)}</strong>
            <button class="iv-btn-light px-2 text-xs" type="button" data-desbloquear="${u.id_usuario}">Desbloquear</button></div>`
                )
                .join('') || vacio('No tenés usuarios bloqueados.');
    } else {
        const privacidad = seccion === 'privacidad';
        html = `<form>
            <div class="iv-settings-options">
                ${privacidad ? '<p class="iv-muted mt-0 text-sm">Elegí qué compartís. Tu agenda, historial, entradas y guardados son privados.</p>' : ''}
                ${opcionesCuenta(privacidad ? ajustesPrivacidad : ajustesAvisos, d[seccion])}
            </div>
            <button class="iv-btn mt-3 w-full" type="submit">Guardar ${privacidad ? 'privacidad' : 'notificaciones'}</button>
        </form>`;
    }
    modal(`<section class="iv-settings">
        <header class="iv-profile-card-heading">
            ${seccion === 'menu' ? '' : `<button type="button" data-apartado="menu" aria-label="Volver a configuración" class="iv-profile-icon">${icono('volver')}</button>`}
            <h2 tabindex="-1" class="flex-1">${titulo}</h2>
        </header>
        <p role="alert" class="iv-muted text-sm" hidden></p>
        ${html}
    </section>`);
    const panel = dialogo.querySelector('.iv-settings');
    panel.querySelector('h2').focus({ preventScroll: true });
    dialogo.scrollTop = 0;
    const error = panel.querySelector('[role="alert"]');
    function informar(mensaje) {
        error.textContent = mensaje;
        error.hidden = false;
        error.scrollIntoView({ block: 'nearest' });
    }
    panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => dialogo.close()));
    panel.addEventListener('click', async (e) => {
        const boton = e.target.closest('button');
        if (boton?.dataset.apartado) panelConfiguracion(d, boton.dataset.apartado);
        const id = boton?.dataset.desbloquear;
        if (!id) return;
        boton.disabled = true;
        try {
            await api('bloquear', id, { activo: false });
            d.bloqueados = d.bloqueados.filter((u) => String(u.id_usuario) !== id);
            if (panel.isConnected && dialogo.open) panelConfiguracion(d, 'bloqueados');
        } catch (err) {
            informar(err.message);
            boton.disabled = false;
        }
    });
    panel.querySelector('form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const guardar = form.querySelector('[type="submit"]');
        if (guardar.disabled) return;
        guardar.disabled = true;
        const datos = Object.fromEntries(
            Array.from(form.querySelectorAll('input'), (i) => [i.name, i.checked])
        );
        try {
            const respuesta = await api(seccion, '', datos);
            d[seccion] = datos;
            if (panel.isConnected && dialogo.open) dialogo.close();
            aviso(respuesta.mensaje || 'Preferencias guardadas.');
        } catch (err) {
            informar(err.message);
            guardar.disabled = false;
        }
    });
}

function insigniasPerfil(d) {
    const l = d.logros;
    if (!l.insignias) return '';
    const propias = d.perfil.propio;
    const vacia = propias
        ? 'Participá, organizá eventos y compartí fotos para conseguir tus primeras insignias.'
        : 'Todavía no hay insignias.';
    return `<section id="perfil-insignias" class="iv-panel scroll-mt-24"><h2 class="iv-section-title">${propias ? 'Mis insignias' : 'Insignias'}</h2>
        <div class="flex flex-wrap gap-2">${l.insignias.map((i) => `<span class="iv-chip">${icono('estrella', 'size-4')} ${seguro(i)}</span>`).join('') || `<p class="iv-muted">${vacia}</p>`}</div>
        ${propias ? '<p class="iv-muted mt-4 mb-0 text-xs">20 puntos por asistencia, 30 por evento aprobado y 5 por foto visible.</p>' : ''}
    </section>`;
}

function nivelPerfil(l) {
    if (!l.nivel) return '';
    const nivel = `${icono('estrella', 'size-4')} Nivel ${l.nivel}`;
    return l.insignias
        ? `<a class="iv-profile-level" href="#perfil-insignias" aria-label="Nivel ${l.nivel}. Ver insignias">${nivel} ${icono('flecha', 'size-4')}</a>`
        : `<span class="iv-profile-level">${nivel}</span>`;
}
