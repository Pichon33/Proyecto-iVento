'use strict';

const estadosPublicacion = {
    publicadas: ['Publicadas', 'Publicada', 'check', 'resuelto'],
    pendientes: ['Pendientes', 'Pendiente', 'reloj', 'abierto'],
    finalizadas: ['Finalizadas', 'Finalizada', 'calendario', 'revisando'],
    rechazadas: ['Rechazadas', 'Rechazada', 'aviso', 'rechazada'],
    canceladas: ['Canceladas', 'Cancelada', 'cerrar', 'descartado'],
};
function estadoPublicacion(e) {
    if (e.cancelado) return 'canceladas';
    if (e.estado === 'Rechazado') return 'rechazadas';
    if (e.estado === 'Pendiente') return 'pendientes';
    return e.pasado ? 'finalizadas' : 'publicadas';
}
function filtrarPublicaciones(lista, f) {
    const normalizar = (s) =>
        String(s || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    const q = normalizar(f.q);
    return lista
        .filter(
            (e) =>
                (!f.estado || estadoPublicacion(e) === f.estado) &&
                (!q || normalizar(e.titulo).includes(q)) &&
                (!f.categoria || e.categoria === f.categoria) &&
                (!f.ciudad || e.ciudad === f.ciudad) &&
                (!f.fecha || (e.fecha <= f.fecha && (e.fecha_fin || e.fecha) >= f.fecha)) &&
                (!f.autoria || e.propia === (f.autoria === 'propias'))
        )
        .sort((a, b) => {
            if (f.orden === 'recientes') return b.id_evento - a.id_evento;
            if (f.orden === 'antiguas') return a.id_evento - b.id_evento;
            const fecha = (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
            return Number(a.pasado) - Number(b.pasado) || (a.pasado ? -fecha : fecha);
        });
}
function insigniaPublicacion(e) {
    const [, etiqueta, icon, tono] = estadosPublicacion[estadoPublicacion(e)];
    return `<span class="iv-mod-status" data-tono="${tono}">${icono(icon, 'size-3.5')}${etiqueta}</span>`;
}
function tarjetaPublicacion(e) {
    const id = e.id_evento,
        p = e.permisos || [],
        corregir = e.estado === 'Rechazado' && p.includes('editar');
    const puerta =
        p.includes('acceso') && !e.propia && !e.pasado && !e.cancelado && e.estado === 'Aprobado';
    const metricas = [
        ['comunidad', Number(e.asistentes), 'Anotados'],
        ['corazon', Number(e.guardados), 'Guardados'],
        ['estrella', e.valoracion == null ? '—' : Number(e.valoracion).toFixed(1), 'Valoración'],
    ];
    return `<article class="iv-pub-card">
        <div class="iv-pub-cover">${portada(e)}<span>${insigniaPublicacion(e)}</span></div>
        <div class="iv-pub-body">
            <div class="iv-pub-meta">${seguro(e.categoria)}${e.visibilidad === 'privado' ? ' · Privada' : ''}${e.propia ? '' : ' · ' + seguro(e.rol_equipo || 'Colaboración')}</div>
            <h3>${seguro(e.titulo)}</h3>
            <p>${icono('calendario', 'size-4')}${fechaBonita(e.fecha)} ${seguro(e.fecha.slice(0, 4))} · ${seguro((e.hora || '').slice(0, 5))}</p>
            <p>${icono('pin', 'size-4')}${seguro([e.ciudad, e.nombre_lugar].filter(Boolean).join(' · ') || 'Sin ubicación')}</p>
            ${corregir ? `<div class="iv-pub-reason"><strong>Motivo del rechazo</strong>${seguro(e.rechazo || 'Sin detalle. Revisá los datos y volvé a enviar la publicación.')}</div>` : ''}
            ${
                p.includes('estadisticas')
                    ? `<div class="iv-pub-stats">${metricas.map(([i, n, t]) => `<div>${icono(i, 'size-4')}${n}<small>${t}</small></div>`).join('')}</div>
`
                    : ''
            }
            <div class="iv-pub-actions">
                <a class="iv-btn-light" href="${ruta('evento', id)}">Ver</a>
                ${puerta ? `<a class="iv-btn-light" href="${ruta('control-acceso', id)}#puerta">${icono('camara', 'size-4')}Modo puerta</a>` : p.includes('editar') ? `<a class="iv-btn-light" href="${ruta('editar-evento', id)}">${icono('lapiz', 'size-4')}${corregir ? 'Corregir' : 'Editar'}</a>` : ''}
                <button class="iv-btn" data-pub="gestionar" data-id="${id}">Gestionar ${icono('flecha', 'size-4')}</button>
            </div>
        </div>
    </article>`;
}
function tarjetaBorrador(b) {
    const nuevo = b.clave.startsWith('nueva');
    const enlace = nuevo ? ruta('crear-evento') + '&borrador=' + b.clave : ruta('editar-evento', b.clave);
    return `<article class="iv-pub-card"><div class="iv-pub-body">
        <div class="iv-pub-meta">${nuevo ? 'Nueva publicación' : 'Cambios sin enviar'}</div>
        <h3>${seguro(b.titulo)}</h3>
        <p>${icono('reloj', 'size-4')}${new Date(b.fecha).toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <div class="iv-pub-actions mt-auto pt-3">
            <a class="iv-btn" href="${enlace}">Continuar</a>
            <button class="iv-btn-light" data-pub="descartar" data-id="${b.clave}">Descartar</button>
        </div></div></article>`;
}
function confirmarPublicacion(titulo, texto, accion) {
    dialogo.returnValue = '';
    modal(`<h2 class="iv-section-title">${seguro(titulo)}</h2><p class="iv-muted break-words">${seguro(texto)}</p>
        <form method="dialog" class="flex flex-wrap gap-2"><button class="iv-btn-light" autofocus>Volver</button>
        <button class="iv-btn" value="aceptar">${seguro(accion)}</button></form>`);
    return new Promise((resolve) =>
        dialogo.addEventListener('close', () => resolve(dialogo.returnValue === 'aceptar'), { once: true })
    );
}

function cuerpoGestion(e, d, puedeCrear) {
    const id = e.id_evento;
    const p = d.permisos || [];
    const compartir = estadoPublicacion(e) === 'publicadas' && e.visibilidad === 'publico';
    return `<div class="iv-review-preview">
        <div>${insigniaPublicacion(e)}</div><strong class="text-base">${seguro(e.titulo)}</strong>
        <small>Organiza ${seguro(e.organizador)} · ${seguro(e.ciudad)}</small>
        ${e.rechazo ? `<div class="iv-pub-reason"><strong>Motivo del rechazo</strong>${seguro(e.rechazo)}</div>` : ''}
        </div>
        <div class="mt-4 grid grid-cols-2 gap-2">
            <a class="iv-btn-light" href="${ruta('evento', id)}">${icono('ojo', 'size-4')} Ver</a>
            ${p.includes('editar') ? `            <a class="iv-btn" href="${ruta('editar-evento', id)}">${icono('lapiz', 'size-4')} ${e.estado === 'Rechazado' ? 'Corregir' : 'Editar'}</a>` : ''}
            ${puedeCrear && p.includes('editar') ? `<button class="iv-btn-light" data-pub="duplicar">${icono('copiar', 'size-4')} Duplicar</button>` : ''}
            ${compartir ? `<button class="iv-btn-light" data-pub="compartir">${icono('compartir', 'size-4')} Compartir</button>` : ''}
        </div>
        ${[
            ['equipo', 'colaboradores', 'comunidad', 'Colaboradores'],
            ['estadisticas', 'estadisticas', 'grafico', 'Estadísticas'],
            ['cupones', 'cupones', 'entrada', 'Cupones y descuentos'],
            ['acceso', 'control-acceso', 'comunidad', 'Asistentes y acceso'],
        ]
            .filter(([permiso]) => p.includes(permiso))
            .map(
                ([, seccion, i, n]) =>
                    `<a href="${ruta(seccion, id)}" class="iv-btn-light my-4 w-full">${icono(i)} ${n} ${icono('flecha', 'size-4')}</a>`
            )
            .join('')}
        ${d.equipo && !e.pasado && (e.cancelado || e.estado === 'Aprobado') ? `<button class="iv-btn-light w-full" data-pub="cancelar">${icono(e.cancelado ? 'check' : 'cerrar', 'size-4')} ${e.cancelado ? 'Reactivar' : 'Cancelar'} publicación</button>` : ''}`;
}

async function misPublicaciones() {
    const { publicaciones: lista } = await api('publicaciones');
    const { id: uid, rol } = sesion.usuario;
    const puedeCrear = ['Administrador', 'Organizador'].includes(rol);
    const panel = document.getElementById('gestion-publicacion');
    let borradores = [],
        sinAlmacen = false,
        actual,
        ocupado = false;
    try {
        const ids = new Set(
            lista.filter((e) => e.permisos.includes('editar')).map((e) => String(e.id_evento))
        );
        borradores = (await misBorradoresLocales(uid)).filter((b) =>
            b.clave.startsWith('nueva') ? puedeCrear : ids.has(b.clave)
        );
    } catch {
        sinAlmacen = true;
    }

    const nueva = () => {
        const clave = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
            n.toString(16).padStart(2, '0')
        ).join('');
        return ruta('crear-evento') + '&borrador=nueva-' + clave;
    };
    const crear = nueva();
    const opciones = (campo) =>
        [...new Set(lista.map((e) => e[campo]).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'es'))
            .map((v) => `<option>${seguro(v)}</option>`)
            .join('');
    const inicial = parametros.get('estado');
    let estado = inicial === 'borradores' || Object.hasOwn(estadosPublicacion, inicial) ? inicial : '';
    const botonEstado = (id, nombre) => `<button data-estado="${id}">${nombre}</button>`;
    contenido.innerHTML = `<header class="iv-mod-heading">
        <a class="iv-icon" href="${ruta('menu')}" data-volver aria-label="Volver a Mi espacio">${icono('volver')}</a>
        <div><h1>Mis publicaciones</h1><p class="iv-muted">${puedeCrear ? 'Tus eventos, negocios y colaboraciones.' : 'Publicaciones en las que colaborás.'}</p></div>
        ${puedeCrear ? `<a class="iv-btn iv-pub-create" href="${crear}">${icono('mas', 'size-4')} Crear publicación</a>` : ''}
        </header>
        <div class="iv-mod-counts">${Object.entries(estadosPublicacion)
            .slice(0, 4)
            .map(
                ([id, [nombre, , icon, tono]]) =>
                    `<button data-estado="${id}" data-tono="${tono}"><span>${icono(icon)}</span><strong></strong><small>${nombre}</small></button>`
            )
            .join('')}</div>
        <div class="iv-mod-tools"><div class="iv-mod-tabs">${botonEstado('', 'Todas')}${botonEstado('canceladas', 'Canceladas')}${botonEstado('borradores', 'Borradores')}</div>
        <form id="buscar-publicaciones" class="iv-pub-search">
            <input class="iv-input" type="search" name="q" placeholder="Buscar por nombre" aria-label="Buscar por nombre" maxlength="150">
            <button type="button" data-pub="filtros" aria-expanded="false" aria-controls="filtros-publicaciones" class="iv-btn-light">${icono('ajustes', 'size-4')} Filtros</button>
        </form></div>
        <div id="filtros-publicaciones" class="iv-panel iv-pub-filters" hidden>
            <label class="iv-label">Categoría<select class="iv-input" form="buscar-publicaciones" name="categoria"><option value="">Todas</option>${opciones('categoria')}</select></label>
            <label class="iv-label">Ciudad<select class="iv-input" form="buscar-publicaciones" name="ciudad"><option value="">Todas</option>${opciones('ciudad')}</select></label>
            <label class="iv-label">Fecha<input type="date" class="iv-input" form="buscar-publicaciones" name="fecha"></label>
            <label class="iv-label">Participación<select class="iv-input" form="buscar-publicaciones" name="autoria"><option value="">Todas</option><option value="propias">Propias</option><option value="equipo">Colaboraciones</option></select></label>
            <label class="iv-label">Orden<select class="iv-input" form="buscar-publicaciones" name="orden"><option value="">Próximas primero</option><option value="recientes">Más recientes</option><option value="antiguas">Más antiguas</option></select></label>
        </div>
        <div class="iv-mod-total"><h2 aria-live="polite"></h2><button class="iv-btn-light" id="limpiar-filtros" data-pub="limpiar">Limpiar filtros</button></div>
        <div id="lista-publicaciones"></div>`;
    if (typeof prepararRetorno === 'function') prepararRetorno();
    const form = contenido.querySelector('#buscar-publicaciones');
    const filtros = contenido.querySelector('#filtros-publicaciones');
    const toggle = form.querySelector('button');
    const resultados = contenido.querySelector('#lista-publicaciones');
    const limpiar = contenido.querySelector('#limpiar-filtros');
    form.onsubmit = (ev) => ev.preventDefault();
    for (const campo of form.elements) {
        if (campo.name && parametros.has(campo.name)) campo.value = parametros.get(campo.name);
    }
    let expandido = Array.from(filtros.querySelectorAll('input,select')).some((c) => c.value);
    function mostrar() {
        const local = estado === 'borradores';
        const f = Object.fromEntries(new FormData(form));
        const items = local ? borradores : filtrarPublicaciones(lista, { ...f, estado });
        const url = new URL(location.href);
        for (const [k, v] of Object.entries({ ...f, estado })) {
            if (v) url.searchParams.set(k, v);
            else url.searchParams.delete(k);
        }
        if (url.href !== location.href) history.replaceState(history.state, '', url);
        for (const b of contenido.querySelectorAll('[data-estado]')) {
            const key = b.dataset.estado;
            b.setAttribute('aria-pressed', String(estado === key));
            if (b.querySelector('strong'))
                b.querySelector('strong').textContent = lista.filter(
                    (e) => estadoPublicacion(e) === key
                ).length;
            if (key === 'borradores')
                b.textContent = 'Borradores' + (borradores.length ? ' (' + borradores.length + ')' : '');
        }
        form.hidden = local || !lista.length;
        const alta = contenido.querySelector('.iv-pub-create');
        if (alta) alta.hidden = !local && !lista.length;
        filtros.hidden = form.hidden || !expandido;
        toggle.setAttribute('aria-expanded', String(!filtros.hidden));
        limpiar.hidden = local || (!estado && !Object.values(f).some(Boolean));
        contenido.querySelector('.iv-mod-total h2').textContent =
            (local ? 'En este dispositivo' : estadosPublicacion[estado]?.[0] || 'Todas las publicaciones') +
            ' (' +
            items.length +
            ')';
        let html = local
            ? `<p class="iv-muted mb-4">${sinAlmacen ? 'No se pudo acceder al almacenamiento del navegador.' : 'Solo se guardan en este navegador y en este dispositivo.'}</p>`
            : '';
        if (items.length)
            html += `<div class="iv-pub-grid">${items.map(local ? tarjetaBorrador : tarjetaPublicacion).join('')}</div>`;
        else if (local && !sinAlmacen)
            html += vacio(
                'Todavía no tenés borradores',
                'Los cambios se guardan mientras completás el formulario.'
            );
        else if (!local && !lista.length && puedeCrear)
            html += `<div class="iv-empty iv-empty-bruno"><img src="public/img/bruno.webp" width="120" height="120" alt=""><div>
            <p class="iv-empty-title">Tu próximo plan empieza acá</p><p>Contale a tu ciudad qué estás organizando.</p>
            <a class="iv-btn mt-3" href="${crear}">Crear mi primera publicación</a></div></div>`;
        else if (!local)
            html += vacioBruno('No hay coincidencias', 'Probá con otro nombre o cambiá los filtros.', true);
        resultados.innerHTML = html;
    }
    form.oninput = mostrar;
    filtros.onchange = mostrar;
    mostrar();
    // Al volver desde el editor, la caché de navegación puede conservar datos anteriores.
    window.addEventListener('pageshow', (ev) => {
        if (ev.persisted) location.reload();
    });

    async function gestionar(e) {
        actual = e;
        const d = await api('gestion-publicacion', e.id_evento);
        panel.innerHTML = `<header><h2 id="titulo-gestion">Gestionar publicación</h2>
            <button class="iv-icon" data-pub="cerrar" aria-label="Cerrar gestión">${icono('cerrar')}</button></header>
            <div class="iv-review-body">${cuerpoGestion(e, d, puedeCrear)}<p class="iv-muted pt-3" role="status"></p></div>`;
        if (!panel.open) {
            panel.showModal();
            panel.scrollTop = 0;
        }
    }
    function informar(mensaje) {
        if (!panel.open) return aviso(mensaje);
        const destino = panel.querySelector('[role=status]');
        destino.textContent = mensaje;
        destino.scrollIntoView({ block: 'nearest' });
    }
    async function ejecutar(fn) {
        if (ocupado) return;
        ocupado = true;
        try {
            await fn();
        } catch (error) {
            if (error.name !== 'AbortError') informar(error.message);
        } finally {
            ocupado = false;
        }
    }
    contenido.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-estado')) {
            estado = estado === b.dataset.estado ? '' : b.dataset.estado;
            mostrar();
        } else if (b.dataset.pub === 'limpiar') {
            form.reset();
            estado = '';
            mostrar();
        } else if (b.dataset.pub === 'filtros') {
            expandido = !expandido;
            mostrar();
        } else if (b.dataset.pub === 'gestionar') {
            ejecutar(() => gestionar(lista.find((e) => e.id_evento === Number(b.dataset.id))));
        } else if (b.dataset.pub === 'descartar')
            ejecutar(async () => {
                const clave = b.dataset.id;
                if (
                    !(await confirmarPublicacion(
                        '¿Descartar el borrador?',
                        'Se perderán los cambios locales. La publicación original se conserva.',
                        'Descartar'
                    ))
                )
                    return;
                await borradorLocal(uid + ':' + clave, 'delete');
                borradores = borradores.filter((b) => b.clave !== clave);
                mostrar();
                aviso('Borrador descartado.');
            });
    });
    panel.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-pub]');
        if (!b) return;
        ejecutar(async () => {
            const id = actual.id_evento;
            switch (b.dataset.pub) {
                case 'cerrar':
                    panel.close();
                    break;
                case 'cancelar': {
                    const accion = actual.cancelado ? 'Reactivar' : 'Cancelar';
                    if (
                        !(await confirmarPublicacion(
                            '¿' + accion + ' la publicación?',
                            actual.titulo + '. Se avisará a los participantes.',
                            accion + ' publicación'
                        ))
                    )
                        return;
                    await api('cancelar', id, { cancelado: !actual.cancelado });
                    actual.cancelado = !actual.cancelado;
                    panel.close();
                    mostrar();
                    aviso(actual.cancelado ? 'Publicación cancelada.' : 'Publicación reactivada.');
                    break;
                }
                case 'duplicar': {
                    if (
                        !(await confirmarPublicacion(
                            '¿Duplicar la publicación?',
                            'Se creará una copia pendiente de aprobación. Podés editarla a continuación.',
                            'Duplicar'
                        ))
                    )
                        return;
                    const copia = await api('duplicar', id, {});
                    location.href = ruta('editar-evento', copia.id);
                    break;
                }
                case 'compartir': {
                    const url = new URL(ruta('evento', id), location.href).href;
                    if (navigator.share) await navigator.share({ title: actual.titulo, url });
                    else if (navigator.clipboard) {
                        await navigator.clipboard.writeText(url);
                        informar('Enlace copiado.');
                    } else
                        modal(
                            `<label class="iv-label">Copiá el enlace<input class="iv-input" readonly value="${seguro(url)}"></label>`
                        );
                    break;
                }
            }
        });
    });
}
