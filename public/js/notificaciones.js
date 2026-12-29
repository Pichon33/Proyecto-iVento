'use strict';

const filtrosAviso = {
    todas: ['Todas', 'aviso'],
    nuevas: ['Sin leer', 'correo'],
    hoy: ['Hoy', 'calendario'],
    eventos: ['Eventos', 'calendario'],
    entradas: ['Entradas', 'entrada'],
    comunidad: ['Comunidad', 'comunidad'],
    recordatorios: ['Recordatorios', 'reloj'],
    seguridad: ['Seguridad', 'escudo'],
    archivo: ['Archivo', 'archivo'],
};

function grupoAviso(fecha, hoy) {
    const dias = Math.round((Date.parse(hoy) - Date.parse(fecha.slice(0, 10))) / 86400000);
    if (dias <= 0) return 'Hoy';
    if (dias === 1) return 'Ayer';
    return dias <= (new Date(hoy).getUTCDay() + 6) % 7 ? 'Esta semana' : 'Anteriores';
}

function tarjetaAviso(n, d) {
    const [tipo, simbolo] = tipoAviso(n);
    const imagen = imagenSegura(n.avatar || n.imagen);
    const accion = accionAviso(n);
    const nueva = !Number(n.leida);
    const contenidoAviso = `
        <span class="iv-notice-art" data-clase="${seguro(n.clase)}">
            ${imagen ? `<img src="${imagen}" loading="lazy" alt="">` : ''}
            <span>${icono(simbolo, 'size-5')}</span>
        </span>
        <span class="min-w-0 flex-1">
            <strong class="iv-notice-type">${tipo}${nueva ? '<i aria-label="Sin leer"></i>' : ''}</strong>
            <span class="my-1 block break-words leading-relaxed">${seguro(n.texto)}</span>
            <time class="iv-muted block text-xs" title="${seguro(n.fecha)}">${fechaAviso(n, d.hoy, d.ahora)}</time>
            ${accion ? `<span class="iv-notice-action">${accion[0]}${icono('flecha', 'size-3.5')}</span>` : ''}
        </span>`;
    const attrs = `class="iv-notice-body" data-aviso="abrir" data-id="${n.id}"`;
    return `<article class="iv-notice" data-nueva="${nueva}">
        ${accion ? `<a ${attrs} href="${seguro(accion[1])}">${contenidoAviso}</a>` : `<button ${attrs}>${contenidoAviso}</button>`}
        <button class="iv-notice-more" aria-label="Opciones de ${tipo}" data-aviso="menu" data-id="${n.id}">•••</button>
    </article>`;
}

function tarjetaInvitacionEquipo(i) {
    return `<article class="iv-panel iv-eq-invite">
        <div class="iv-gate-cover">${portada(i)}</div><div class="min-w-0">
        <h3>${seguro(i.titulo)}</h3>
        <p>${seguro(i.username)} te invitó como <strong>${seguro(i.rol)}</strong>.</p>
        <ul>${i.permisos.map((p) => `<li>${seguro(p)}</li>`).join('')}</ul>
        <div class="flex flex-wrap gap-2"><button class="iv-btn" data-responder="aceptar" data-evento="${Number(i.id_evento)}">Aceptar</button>
        <button class="iv-btn-light" data-responder="rechazar" data-evento="${Number(i.id_evento)}">Rechazar</button></div></div></article>`;
}

async function notificaciones() {
    const el = (id) => document.getElementById(id);
    const filtros = Object.keys(filtrosAviso);
    let vista = filtros.includes(parametros.get('vista')) ? parametros.get('vista') : 'todas';
    let q = '',
        datos,
        filas = [],
        version = 0,
        espera,
        temporizador,
        ocupado = false;
    const anterior = history.state?.bandeja;
    const restaurar = anterior?.uid === sesion.usuario.id ? anterior : null;
    if (restaurar && location.hash !== '#invitaciones-equipo') {
        vista = restaurar.vista;
        q = restaurar.q;
    }
    const cerrados = new Set(restaurar?.cerrados);
    function recordar() {
        const bandeja = {
            uid: sesion.usuario.id,
            vista,
            q,
            cerrados: [...cerrados],
            cantidad: filas.length,
            y: scrollY,
        };
        history.replaceState({ ...history.state, bandeja }, '');
    }
    const boton = (accion, simbolo, nombre, id = '', clase = 'iv-btn-light') =>
        `<button type="button" class="${clase}" data-aviso="${accion}" data-id="${id}">${icono(simbolo, 'size-4 shrink-0')}${nombre}</button>`;
    const filtro = (v, clase) => {
        const [nombre, simbolo] = filtrosAviso[v];
        const chip = clase === 'iv-chip';
        return `<button class="${clase}" data-aviso="filtro" data-v="${v}" aria-pressed="${vista === v}" ${vista === v ? 'aria-current="true"' : ''}>
            ${chip ? '' : icono(simbolo)}<span>${nombre}</span>${chip ? '' : `<strong>${datos.totales[v]}</strong>`}</button>`;
    };
    contenido.innerHTML = `<header class="mb-4 flex items-center justify-between gap-2">
            <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Notificaciones</h1>
            <button class="iv-btn-light px-3" data-aviso="ajustes" aria-label="Preferencias de notificaciones">${icono('engranaje')}<span class="hidden sm:inline">Preferencias</span></button>
        </header>
        <div class="grid items-start gap-4 lg:grid-cols-[minmax(250px,1fr)_3fr] lg:gap-6">
            <aside class="iv-panel sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-auto p-3 lg:block">
                <nav id="nav-avisos" aria-label="Notificaciones"></nav>
            </aside>
            <section class="min-w-0">
                <div class="iv-saved-stats" id="stats-avisos"></div>
                <section id="invitaciones-equipo" aria-live="polite"></section>
                <label class="relative block">${icono('buscar', 'absolute left-3 top-1/2 -translate-y-1/2 size-5 text-violet-600 dark:text-iv-accent')}
                    <input type="search" maxlength="100" class="iv-input pl-11" id="buscar-avisos" placeholder="Buscar notificaciones" aria-label="Buscar notificaciones">
                </label>
                <div id="filtros-avisos" class="iv-saved-filters lg:hidden"></div>
                <div id="acciones-avisos" class="my-3 flex items-center justify-between gap-2"></div>
                <div id="lista-avisos" aria-busy="true"><p role="status">Cargando avisos…</p></div>
            </section>
        </div>
        <div id="deshacer-aviso" role="status" class="iv-toast hidden"></div>`;
    function dibujar() {
        const totales = datos.totales;
        const invitaciones = datos.invitacionesEquipo || [];
        el('invitaciones-equipo').innerHTML =
            invitaciones.length && ['todas', 'comunidad', 'nuevas'].includes(vista) && !q
                ? `<h2 class="text-lg">Invitaciones al equipo (${invitaciones.length})</h2>${invitaciones.map(tarjetaInvitacionEquipo).join('')}`
                : '';
        el('nav-avisos').innerHTML = filtros.map((v) => filtro(v, 'iv-saved-link')).join('');
        el('stats-avisos').innerHTML = filtros
            .slice(0, 3)
            .map((v) => filtro(v, 'iv-saved-stat'))
            .join('');
        const chips = el('filtros-avisos');
        chips.innerHTML = filtros.map((v) => filtro(v, 'iv-chip')).join('');
        const activo = chips.querySelector('[aria-pressed=true]');
        if (activo) chips.scrollLeft = activo.offsetLeft - chips.offsetLeft - 8;
        const lectura = totales.nuevas && vista !== 'archivo' && !q;
        el('acciones-avisos').innerHTML =
            `<strong class="iv-muted text-sm" role="status">${q ? 'Resultados' : filtrosAviso[vista][0] + ' · ' + totales[vista]}</strong>
            ${lectura ? boton('todas', 'check', 'Marcar todas como leídas', '', 'iv-notice-action min-h-11') : ''}`;
        const grupos = new Map();
        for (const n of filas) {
            const grupo = grupoAviso(n.fecha, datos.hoy);
            if (!grupos.has(grupo)) grupos.set(grupo, []);
            grupos.get(grupo).push(n);
        }
        const lista = el('lista-avisos');
        lista.innerHTML =
            [...grupos]
                .map(
                    ([
                        nombre,
                        items,
                    ]) => `<details class="iv-saved-group" data-grupo="${nombre}" ${cerrados.has(nombre) ? '' : 'open'}>
            <summary>${icono('reloj', 'size-4')}${nombre}<small>${items.length}</small>${icono('flecha', 'ml-auto size-4')}</summary>
            <div class="mt-2 grid gap-2">${items.map((n) => tarjetaAviso(n, datos)).join('')}</div></details>`
                )
                .join('') + (datos.mas ? boton('mas', 'mas', 'Cargar más', '', 'iv-btn-light w-full') : '');
        if (!filas.length) {
            const mensaje = q
                ? 'No encontramos avisos para esa búsqueda.'
                : vista === 'archivo'
                  ? 'Tus avisos archivados aparecerán acá.'
                  : vista === 'nuevas' || vista === 'todas'
                    ? 'Te avisaremos cuando haya novedades en tus planes.'
                    : 'No hay notificaciones en esta sección.';
            lista.innerHTML = `<div class="iv-empty iv-empty-bruno"><img alt="" src="public/img/bruno.webp" width="100" height="100">
                <div><p class="iv-empty-title">${q ? 'Sin resultados' : vista === 'archivo' ? 'Archivo vacío' : '¡Estás al día!'}</p>
                <p>${mensaje}</p>${q || vista !== 'todas' ? boton('limpiar', 'volver', 'Ver todas') : ''}</div></div>`;
        }
    }

    async function cargar(mas = false, silencioso = false, cantidad = 20) {
        const actual = ++version;
        const lista = el('lista-avisos');
        if (!silencioso) lista.setAttribute('aria-busy', 'true');
        try {
            const pedir = (antes, limite) =>
                api('notificaciones', '', undefined, { vista, q, antes, cantidad: Math.min(100, limite) });
            const d = await pedir(mas ? filas.at(-1)?.id || '' : '', cantidad);
            if (actual !== version) return;
            if (silencioso && filas.length > 20) {
                if (
                    JSON.stringify(d.totales) !== JSON.stringify(datos.totales) ||
                    d.notificaciones[0]?.id !== filas[0]?.id
                ) {
                    datos.totales = d.totales;
                    dibujar();
                    el('acciones-avisos').innerHTML = boton(
                        'actualizar',
                        'aviso',
                        'Actualizar notificaciones'
                    );
                }
                return;
            }
            // Al volver de un evento o cambiar un aviso antiguo, mantener las páginas ya abiertas.
            while (d.mas && d.notificaciones.length < cantidad) {
                const otra = await pedir(d.notificaciones.at(-1).id, cantidad - d.notificaciones.length);
                if (actual !== version) return;
                d.notificaciones.push(...otra.notificaciones);
                d.mas = otra.mas;
            }
            if (
                silencioso &&
                JSON.stringify(filas) === JSON.stringify(d.notificaciones) &&
                JSON.stringify(datos.totales) === JSON.stringify(d.totales) &&
                datos.hoy === d.hoy &&
                Math.floor(datos.ahora / 60) === Math.floor(d.ahora / 60)
            ) {
                datos.preferencias = d.preferencias;
                return;
            }
            datos = d;
            filas = mas ? filas.concat(d.notificaciones) : d.notificaciones;
            dibujar();
        } catch (err) {
            if (actual !== version || silencioso) return;
            if (!mas)
                lista.innerHTML = `<p class="iv-muted">${seguro(err.message)}</p>${boton('actualizar', 'volver', 'Reintentar')}`;
            else aviso(err.message);
        } finally {
            if (actual === version) lista.setAttribute('aria-busy', 'false');
        }
    }

    // Comentarios y recordatorios ya tienen su propio interruptor en el perfil.
    function categoriaPropia(n) {
        return ['comentarios', 'recordatorios'].includes(n.clase);
    }
    function estaSilenciado(n) {
        return categoriaPropia(n)
            ? !Number(datos.preferencias[n.clase])
            : datos.preferencias.silenciados.includes(n.clase);
    }
    function menu(n) {
        const silenciado = estaSilenciado(n);
        const nombre = tiposAviso[n.clase]?.[2];
        modal(`<section class="iv-saved-dialog">
            <h2 class="iv-section-title mr-10">Opciones del aviso</h2>
            <p class="iv-muted break-words">${seguro(n.texto)}</p>
            <div class="grid gap-2">
                ${Number(n.leida) ? boton('no-leer', 'correo', 'Marcar como no leída', n.id) : boton('leer', 'check', 'Marcar como leída', n.id)}
                ${Number(n.archivada) ? boton('recuperar', 'volver', 'Volver a la bandeja', n.id) : boton('archivar', 'archivo', 'Archivar', n.id)}
                ${nombre ? boton('silenciar', 'aviso', (silenciado ? 'Reactivar' : 'Silenciar') + ' · ' + nombre, n.id) : ''}
                ${boton('eliminar', 'cerrar', 'Eliminar', n.id, 'iv-btn-light text-rose-700 dark:text-rose-300')}
            </div><p role="alert" class="iv-muted"></p></section>`);
    }
    function ajustes() {
        const p = datos.preferencias;
        const tipos = p.silenciados.map((c) => [c, tiposAviso[c][2]]);
        modal(`<section class="iv-settings"><header class="iv-profile-card-heading"><h2>Notificaciones</h2></header>
            <form id="preferencias-avisos">
                <div class="iv-settings-options">
                    <p class="iv-muted text-sm">Elegí qué avisos querés recibir en iVento.</p>
                    ${opcionesCuenta(
                        ajustesAvisos.filter(([k]) => k !== 'correo'),
                        p
                    )}
                    ${
                        tipos.length
                            ? `<h3 class="text-base">Tipos silenciados</h3><p class="iv-muted text-sm">Activá los que quieras volver a recibir dentro de cada categoría.</p>${opcionesCuenta(
                                  tipos.map(([k, v]) => ['activar-' + k, v]),
                                  {}
                              )}`
                            : ''
                    }
                </div>
                <button class="iv-btn mt-3 w-full" type="submit">Guardar preferencias</button>
                <p role="alert" class="iv-muted"></p>
            </form></section>`);
        el('preferencias-avisos').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const form = ev.currentTarget;
            const valores = new FormData(form);
            const cambios = { silenciados: p.silenciados.filter((k) => !valores.has('activar-' + k)) };
            for (const k of ['comentarios', 'recordatorios', 'cambios', 'social'])
                cambios[k] = valores.has(k);
            const guardar = form.querySelector('button');
            guardar.disabled = true;
            try {
                await api('preferencias-avisos', '', cambios);
                datos.preferencias = cambios;
                dialogo.close();
                aviso('Preferencias guardadas.');
            } catch (err) {
                form.querySelector('[role=alert]').textContent = err.message;
            } finally {
                guardar.disabled = false;
            }
        });
    }

    function ofrecerDeshacer(id) {
        const zona = el('deshacer-aviso');
        clearTimeout(temporizador);
        zona.innerHTML = `Aviso eliminado. ${boton('deshacer', 'volver', 'Deshacer', id, 'iv-btn ml-2')}`;
        zona.classList.remove('hidden');
        temporizador = setTimeout(() => zona.classList.add('hidden'), 12000);
    }
    async function actuar(b) {
        const accion = b.dataset.aviso,
            id = Number(b.dataset.id);
        const n = filas.find((f) => Number(f.id) === id);
        if (accion === 'ajustes') {
            ajustes();
            return;
        }
        if (accion === 'menu') {
            menu(n);
            return;
        }
        if (accion === 'mas' || accion === 'actualizar') {
            await cargar(accion === 'mas', false, accion === 'mas' ? 20 : Math.max(20, filas.length));
            return;
        }
        if (accion === 'filtro' || accion === 'limpiar') {
            clearTimeout(espera);
            vista = b.dataset.v || 'todas';
            if (accion === 'limpiar') el('buscar-avisos').value = q = '';
            cerrados.clear();
            await cargar();
            return;
        }
        if (accion === 'silenciar') {
            const p = datos.preferencias;
            const activar = estaSilenciado(n);
            const cambios = { ...p };
            if (categoriaPropia(n)) cambios[n.clase] = activar;
            else
                cambios.silenciados = activar
                    ? p.silenciados.filter((c) => c !== n.clase)
                    : [...p.silenciados, n.clase];
            await api('preferencias-avisos', '', cambios);
            datos.preferencias = cambios;
            dialogo.close();
            aviso(
                activar
                    ? 'Tipo de aviso reactivado.'
                    : 'Tipo de aviso silenciado. Podés reactivarlo en Preferencias.'
            );
            return;
        }
        if (accion === 'abrir') {
            if (!Number(n.leida)) await api('leer', id, {});
            if (b.href) {
                recordar();
                location.href = b.href;
                return;
            }
            modal(`<section class="iv-saved-dialog"><h2 class="iv-section-title mr-10">${tiposAviso[n.clase]?.[0] || 'Notificación'}</h2>
                <p class="break-words">${seguro(n.texto)}</p><p class="iv-muted">${seguro(n.fecha)}</p></section>`);
        } else {
            if (accion === 'todas') await api('leer', '', {});
            else await api('gestionar-aviso', id, { operacion: accion });
            if (dialogo.open) dialogo.close();
            if (accion === 'eliminar') ofrecerDeshacer(id);
            if (accion === 'deshacer') el('deshacer-aviso').classList.add('hidden');
        }
        await cargar(false, false, Math.max(filas.length, 20));
    }
    el('invitaciones-equipo').onclick = async (ev) => {
        const b = ev.target.closest('[data-responder]');
        if (!b || ocupado) return;
        const i = datos.invitacionesEquipo.find((x) => Number(x.id_evento) === Number(b.dataset.evento));
        if (!i) return;
        ocupado = b.disabled = true;
        try {
            const aceptar = b.dataset.responder === 'aceptar';
            await api('responder-equipo', i.id_evento, { aceptar, clave: i.clave });
            if (aceptar) {
                location.href = ruta('publicaciones');
                return;
            }
            await cargar();
            aviso('Invitación rechazada.');
        } catch (err) {
            aviso(err.message);
            await cargar();
        } finally {
            ocupado = b.disabled = false;
        }
    };
    document.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-aviso]');
        if (!b || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
        ev.preventDefault();
        if (ocupado || (!datos && b.dataset.aviso !== 'actualizar')) return;
        ocupado = true;
        try {
            await actuar(b);
        } catch (err) {
            const error = dialogo.open && dialogo.querySelector('[role=alert]');
            if (error) error.textContent = err.message;
            else aviso(err.message);
        } finally {
            ocupado = false;
        }
    });
    el('buscar-avisos').addEventListener('input', (ev) => {
        q = ev.target.value;
        cerrados.clear();
        clearTimeout(espera);
        ++version;
        espera = setTimeout(() => cargar(), 220);
    });
    el('lista-avisos').addEventListener(
        'toggle',
        (ev) => {
            const grupo = ev.target.dataset.grupo;
            if (grupo && ev.target.isConnected)
                ev.target.open ? cerrados.delete(grupo) : cerrados.add(grupo);
        },
        true
    );
    el('lista-avisos').addEventListener(
        'error',
        (ev) => {
            if (ev.target.tagName === 'IMG') ev.target.remove();
        },
        true
    );
    const refrescar = () => {
        if (
            !document.hidden &&
            !dialogo.open &&
            !ocupado &&
            datos &&
            !el('lista-avisos').contains(document.activeElement)
        )
            cargar(false, true);
    };
    document.addEventListener('visibilitychange', refrescar);
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            ocupado = false;
            cargar(false, false, Math.max(20, filas.length));
        }
    });
    setInterval(refrescar, 45000);
    el('buscar-avisos').value = q;
    await cargar(false, false, Math.max(20, restaurar?.cantidad || 0));
    if (location.hash === '#invitaciones-equipo')
        el('invitaciones-equipo').scrollIntoView({ block: 'start' });
    if (restaurar) window.scrollTo(0, restaurar.y);
}
