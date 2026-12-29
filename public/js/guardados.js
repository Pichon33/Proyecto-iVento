'use strict';

const plazosGuardados = { 168: 'Una semana antes', 24: 'Un día antes', 2: 'Dos horas antes' };
const filtrosGuardados = {
    todos: 'Todos',
    hoy: 'Hoy',
    finde: 'Este finde',
    gratis: 'Gratis',
    ciudad: 'Mi ciudad',
    pasados: 'Finalizados',
};
const vigenteGuardado = (e) => !e.pasado && !Number(e.cancelado) && e.estado === 'Aprobado';
const eventoPublico = (e) => e.visibilidad === 'publico' && e.estado === 'Aprobado';
const textoGuardado = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
const cantidadPlanes = (n) => n + (n === 1 ? ' evento' : ' eventos');

function filtrarGuardados(filas, busqueda, filtro, hoy, ciudad) {
    const texto = textoGuardado(busqueda);
    return filas.filter((e) => {
        const lugar = e.ciudad || e.ciudad_tarjeta;
        if (
            texto &&
            !textoGuardado([e.titulo, e.categoria, lugar, e.nombre_lugar, e.direccion].join(' ')).includes(
                texto
            )
        )
            return false;
        if (filtro === 'ciudad')
            return (
                Boolean(ciudad) &&
                textoGuardado(lugar).replace(/ \(aprox\.\)$/, '') === textoGuardado(ciudad)
            );
        if (filtro === 'gratis') return !Number(e.precio_uyu);
        return filtro === 'todos' || fechaEnFiltro(e, filtro, hoy);
    });
}

function agruparGuardados(filas, hoy) {
    const inicio = Date.parse(hoy);
    const fecha = (n) => new Date(inicio + n * 86400000).toISOString().slice(0, 10);
    const manana = fecha(1),
        domingo = fecha(7 - (new Date(inicio).getUTCDay() || 7));
    const grupos = {
        'Hoy y mañana': [],
        'Esta semana': [],
        Próximamente: [],
        Cancelados: [],
        Finalizados: [],
    };
    for (const e of filas) {
        const grupo = e.pasado
            ? 'Finalizados'
            : Number(e.cancelado)
              ? 'Cancelados'
              : e.fecha <= manana
                ? 'Hoy y mañana'
                : e.fecha <= domingo
                  ? 'Esta semana'
                  : 'Próximamente';
        grupos[grupo].push(e);
    }
    grupos.Finalizados.reverse();
    return Object.entries(grupos).filter(([, planes]) => planes.length);
}

function paginaLista(l, filas, previa = false) {
    return `<header class="mb-5 flex items-center gap-3">${insigniaLista(l)}<div class="min-w-0">
        <div class="iv-kicker">Lista compartida · ${cantidadPlanes(filas.length)}</div>
        <h1 class="iv-title m-0 break-words">${seguro(l.nombre)}</h1></div></header>
        ${
            filas.length
                ? `<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${filas.map((e) => tarjetaCatalogo(e, { sinCorazon: previa })).join('')}</div>`
                : vacioBruno(
                      'Todavía no hay eventos públicos',
                      'Los eventos públicos de esta lista van a aparecer acá.'
                  )
        }`;
}

async function listaPublica() {
    const d = await api('lista-publica', '', undefined, { token: parametros.get('token') || '' });
    eventos = d.eventos;
    contenido.innerHTML = paginaLista(d.lista, d.eventos);
}

async function guardados() {
    const el = (id) => document.getElementById(id);
    const vistas = {
        todos: 'Guardados',
        proximos: 'Próximos',
        listas: 'Mis listas',
        avisos: 'Recordatorios',
    };
    const simbolos = { todos: 'corazon', proximos: 'calendario', listas: 'entrada', avisos: 'aviso' };
    let datos,
        indice,
        vista,
        lista,
        filtro,
        busqueda,
        seleccion,
        pendientes = [],
        ocupada = false;
    const obtenerLista = (id) => datos.listas.find((l) => Number(l.id) === Number(id));
    const proximo = (e) => vigenteGuardado(e) && e.fecha + ' ' + e.hora > datos.ahora;
    const conAviso = () => datos.favoritos.filter((e) => proximo(e) && e.recordatorio);
    const planesLista = (l) =>
        l.ids
            .map((id) => indice.get(id))
            .filter(Boolean)
            .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const fuente = () =>
        lista
            ? planesLista(lista)
            : vista === 'avisos'
              ? conAviso()
              : vista === 'proximos'
                ? datos.favoritos.filter(vigenteGuardado)
                : datos.favoritos;
    const enlace = (v, id) => ruta('favoritos', id) + (v !== 'todos' && v !== 'lista' ? '&vista=' + v : '');
    const privacidad = (l) => (Number(l.publica) ? 'Compartida' : 'Privada');
    const crear = `<button class="iv-btn whitespace-nowrap" data-g="nueva">${icono('mas', 'size-4')} Nueva lista</button>`;
    const abrir = (titulo, html) =>
        modal(
            `<section class="iv-saved-dialog"><h2 class="iv-section-title mr-10 break-words">${seguro(titulo)}</h2>${html}<p role="status" class="mb-0 text-sm" id="estado-lista"></p></section>`
        );
    const accion = (g, id, simbolo, nombre, extras = '') =>
        `<button type="button" data-g="${g}" data-id="${id}" class="iv-saved-action" title="${seguro(nombre)}" aria-label="${seguro(nombre)}" ${extras}>${icono(simbolo)}</button>`;
    const opcion = (g, id, s, t) =>
        `<button type="button" data-g="${g}" data-id="${id}" class="iv-btn-light w-full justify-start">${icono(s)} ${seguro(t)}</button>`;

    async function cargar() {
        datos = await api('listas');
        indice = new Map([...datos.favoritos, ...datos.otros].map((e) => [e.id_evento, e]));
        if (lista) lista = obtenerLista(lista.id);
        if (!fuente().length) {
            filtro = 'todos';
            busqueda = '';
        }
    }

    function cambiar(v, id, guardar = true) {
        abiertos.clear();
        lista = obtenerLista(id);
        vista = lista ? (v === 'previa' ? 'previa' : 'lista') : Object.hasOwn(vistas, v) ? v : 'todos';
        filtro = 'todos';
        busqueda = '';
        seleccion = null;
        if (guardar && location.href !== new URL(enlace(vista, lista?.id), location.href).href)
            history.pushState({}, '', enlace(vista, lista?.id));
        dibujar();
        if (guardar) window.scrollTo(0, 0);
    }
    function leerRuta() {
        const p = new URLSearchParams(location.search);
        const id = p.get('id');
        cambiar(p.get('vista'), id, false);
        if (id && !lista) aviso('La lista ya no está disponible.');
    }

    function tarjetaLista(l) {
        const fotos = planesLista(l).slice(0, 4);
        return `<article class="iv-list-tile" data-activa="${lista?.id === l.id}">
            <a href="${enlace('lista', l.id)}" data-g="lista" data-id="${l.id}">
                <span class="iv-list-cover" data-fotos="${fotos.length}">${fotos.map((e) => `<img src="${portadaCatalogo(e)}" alt="" loading="lazy">`).join('')}${insigniaLista(l)}</span>
                <span class="min-w-0"><strong class="block truncate">${seguro(l.nombre)}</strong>
                <span class="mt-1 block text-xs text-slate-600 dark:text-iv-muted">${cantidadPlanes(l.cantidad)} · ${privacidad(l)}</span></span>
            </a>
            <button class="iv-saved-action" data-g="menu" data-id="${l.id}" aria-label="Opciones de ${seguro(l.nombre)}">•••</button></article>`;
    }

    function dibujar() {
        if (vista === 'previa' && lista) {
            contenido.innerHTML =
                `<div class="iv-panel mb-5 flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                Vista de visitante · Solo eventos públicos
                <button class="iv-btn-light" data-g="lista" data-id="${lista.id}">${icono('volver')} Volver a la lista</button></div>` +
                paginaLista(lista, planesLista(lista).filter(eventoPublico), true);
            return;
        }
        const totales = {
            todos: datos.favoritos.length,
            proximos: datos.favoritos.filter(vigenteGuardado).length,
            listas: datos.listas.length,
            avisos: conAviso().length,
        };
        const nav = (
            v,
            lateral
        ) => `<a href="${enlace(v)}" data-g="vista" data-v="${v}" ${vista === v ? 'aria-current="page"' : ''} class="${lateral ? 'iv-saved-link' : 'iv-saved-stat'}">
            ${icono(simbolos[v])}<span>${lateral && v === 'todos' ? 'Todos mis guardados' : vistas[v]}</span><strong>${totales[v]}</strong></a>`;
        const tiles = datos.listas.map(tarjetaLista).join('');
        const posicion = el('mis-listas')?.scrollLeft || 0;
        const lateral = contenido.querySelector('aside')?.scrollTop || 0;
        const desplazamiento = contenido.querySelector('.iv-saved-filters')?.scrollLeft || 0;
        contenido.innerHTML = `<header class="mb-4 flex items-center justify-between gap-2">
            <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Guardados</h1>
            <div class="flex items-center gap-2 lg:hidden">${accion('vista', 0, 'aviso', 'Recordatorios', `data-v="avisos" aria-pressed="${vista === 'avisos'}"`)}${crear}</div>
            <a class="iv-btn-light hidden lg:inline-flex" href="${ruta('eventos')}">${icono('brujula')} Explorar eventos</a>
        </header>
        <div class="grid items-start gap-4 lg:grid-cols-[minmax(250px,1fr)_3fr] lg:gap-6">
            <aside class="iv-panel sticky top-4 hidden max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-y-auto p-3 lg:flex">
                <nav aria-label="Mis planes">${Object.keys(vistas)
                    .map((v) => nav(v, true))
                    .join('')}</nav>
                ${crear}
                ${tiles && vista !== 'listas' ? `<div class="grid gap-2 border-t border-slate-200 pt-3 dark:border-iv-line">${tiles}</div>` : ''}
            </aside>
            <section class="min-w-0">
                <div class="iv-saved-stats">${['todos', 'proximos', 'listas'].map((v) => nav(v, false)).join('')}</div>
                ${tiles && vista !== 'listas' ? `<div class="iv-list-strip lg:hidden" id="mis-listas">${tiles}</div>` : ''}
                <div id="guardados" tabindex="-1" class="scroll-mt-4">
                ${vista === 'listas' ? `<h2 class="iv-section-title">Mis listas</h2>${tiles ? `<div class="grid gap-3 sm:grid-cols-2">${tiles}</div>` : vacioBruno('Creá tu primera lista', 'Usá «Nueva lista» para organizar planes y compartirlos cuando quieras.')}` : interfazEventos()}
                </div>
            </section>
        </div>`;
        if (el('mis-listas')) el('mis-listas').scrollLeft = posicion;
        contenido.querySelector('aside').scrollTop = lateral;
        if (vista !== 'listas') {
            mostrarEventos();
            contenido.querySelector('.iv-saved-filters').scrollLeft =
                filtro === 'todos' ? 0 : desplazamiento;
        }
    }

    function interfazEventos() {
        return `${
            lista
                ? `<div class="mb-4 flex flex-wrap items-center gap-2">
            ${insigniaLista(lista)}<div class="min-w-0 flex-1"><h2 class="iv-section-title m-0 break-words">${seguro(lista.nombre)}</h2>
            <span class="iv-muted text-xs">${privacidad(lista)}</span></div>
            ${accion('compartir', lista.id, 'compartir', 'Compartir lista')}${accion('menu', lista.id, 'ajustes', 'Opciones de la lista')}</div>`
                : ''
        }
            ${vista === 'avisos' ? `<h2 class="iv-section-title">Recordatorios</h2><p class="iv-muted">${datos.avisosActivos ? 'Vas a ver estos avisos al entrar a iVento antes del evento.' : 'Los recordatorios están desactivados en tu perfil.'}</p>` : ''}
            <div ${fuente().length ? '' : 'hidden'}><div class="relative">${icono('buscar', 'pointer-events-none size-5 absolute left-3 top-1/2 -translate-y-1/2 text-violet-600 dark:text-iv-accent')}
                <input id="buscar-guardados" type="search" class="iv-input pl-11" value="${seguro(busqueda)}" placeholder="Buscar evento, lugar o categoría" aria-label="Buscar evento, lugar o categoría"></div>
            <div class="iv-saved-filters">${Object.entries(filtrosGuardados)
                .filter(
                    ([k]) =>
                        !(
                            (k === 'ciudad' && !sesion.ciudadPerfil) ||
                            (k === 'pasados' && ['avisos', 'proximos'].includes(vista))
                        )
                )
                .map(
                    ([k, t]) =>
                        `<button type="button" class="iv-chip" data-g="filtro" data-v="${k}">${t}</button>`
                )
                .join('')}</div>
            </div><div id="barra-guardados"></div><div id="planes-guardados"></div>`;
    }

    function tarjetaGuardada(e) {
        const id = e.id_evento;
        const acciones = seleccion
            ? `<button class="iv-btn-light m-3 mt-0" data-g="marcar" data-id="${id}" aria-pressed="${seleccion.has(id)}">
            ${icono(seleccion.has(id) ? 'check' : 'mas')} ${seleccion.has(id) ? 'Seleccionado' : 'Seleccionar'}</button>`
            : `<div class="iv-saved-actions">
            ${accion('agregar', id, 'mas', 'Agregar a una lista')}
            ${proximo(e) ? accion('aviso', id, 'aviso', plazosGuardados[e.recordatorio] || 'Configurar recordatorio', `aria-pressed="${Boolean(e.recordatorio)}"`) : ''}
            ${eventoPublico(e) ? accion('evento', id, 'compartir', 'Compartir evento') : ''}
            ${Number.isFinite(e.lat) && Number.isFinite(e.lng) ? `<a class="iv-saved-action" href="${ruta('mapa', id)}" title="Ver en el mapa" aria-label="Ver en el mapa">${icono('mapa')}</a>` : ''}
            ${lista ? accion('quitar', id, 'cerrar', 'Quitar de esta lista') : ''}
        </div>`;
        const plazo =
            vista === 'avisos'
                ? `<span class="mb-2 text-center text-sm text-violet-700 dark:text-iv-accent">${plazosGuardados[e.recordatorio]}</span>`
                : '';
        return tarjetaCatalogo(e, {
            guardados: true,
            sinCorazon: Boolean(seleccion),
            acciones: plazo + acciones,
        });
    }

    const abiertos = new Map();
    const filtrados = () => filtrarGuardados(fuente(), busqueda, filtro, sesion.hoy, sesion.ciudadPerfil);
    function barra(n) {
        el('barra-guardados').classList.toggle('iv-selecting', Boolean(seleccion));
        el('barra-guardados').innerHTML =
            `<div class="mb-3 flex min-h-11 flex-wrap items-center gap-2 text-sm">
            <span class="mr-auto text-slate-600 dark:text-iv-muted" role="status">${seleccion ? seleccion.size + ' seleccionados' : cantidadPlanes(n)}</span>
            ${
                seleccion
                    ? `<button class="iv-chip" data-g="seleccionar">Cancelar</button>
                <button class="iv-btn px-3" data-g="agregar" ${seleccion.size ? '' : 'disabled'}>Agregar a lista</button>`
                    : `${busqueda || filtro !== 'todos' ? '<button class="iv-chip" data-g="limpiar" id="limpiar-filtros">Limpiar</button>' : ''}
             ${n ? `<button class="iv-chip" data-g="seleccionar">${icono('check', 'size-4')} Seleccionar</button>` : ''}`
            }</div>`;
    }

    function mostrarEventos() {
        for (const b of contenido.querySelectorAll('[data-g="filtro"]'))
            b.setAttribute('aria-pressed', String(b.dataset.v === filtro));
        const filas = filtrados(),
            zona = el('planes-guardados');
        if (fuente().length) barra(filas.length);
        if (!filas.length) {
            zona.innerHTML =
                busqueda || filtro !== 'todos'
                    ? vacioBruno('Sin coincidencias', 'Probá otra búsqueda o cambiá el filtro.', true)
                    : lista
                      ? vacioBruno(
                            'Esta lista está vacía',
                            'Agregá planes con el botón + de cada tarjeta.'
                        ) +
                        `<a class="iv-btn-light mt-3" data-g="vista" data-v="todos" href="${ruta('favoritos')}">Ir a guardados</a>`
                      : vista === 'avisos'
                        ? vacioBruno(
                              'Sin recordatorios',
                              'Tocá la campana en un evento próximo para elegir cuándo recibir un aviso.'
                          )
                        : vista === 'proximos'
                          ? vacioBruno(
                                'No tenés planes próximos',
                                'Guardá un evento con el corazón para tenerlo a mano.'
                            )
                          : vacioBruno(
                                'Tu próximo plan empieza con un corazón',
                                'Guardá los eventos que te interesen para encontrarlos acá.'
                            );
            return;
        }
        zona.innerHTML = agruparGuardados(filas, sesion.hoy)
            .map(([grupo, planes]) => {
                const abierto =
                    busqueda || filtro !== 'todos' || (abiertos.get(grupo) ?? grupo !== 'Finalizados');
                return `<details class="iv-saved-group" data-grupo-guardado="${grupo}" ${abierto ? 'open' : ''}>
                <summary>${icono(grupo === 'Finalizados' ? 'reloj' : 'calendario')} ${grupo} <small>${planes.length}</small>${icono('flecha', 'ml-auto size-4')}</summary>
                <div class="mt-3 grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-3">${planes.map(tarjetaGuardada).join('')}</div>
            </details>`;
            })
            .join('');
    }

    function editar(l) {
        abrir(
            l ? 'Editar lista' : 'Nueva lista',
            `<form id="form-lista" data-id="${l?.id || ''}" class="grid gap-4">
            <label class="iv-label">Nombre de la lista<input class="iv-input" name="nombre" required maxlength="100" placeholder="Planes del finde" value="${seguro(l?.nombre)}"></label>
            <fieldset><legend>Ícono</legend>${radiosEstilo('icono', iconosLista, l?.icono || 'corazon')}</fieldset>
            <fieldset><legend>Color</legend>${radiosEstilo('color', coloresLista, l?.color || 'violeta')}</fieldset>
            <p class="iv-muted m-0">${l ? privacidad(l) : 'Tu lista empieza siendo privada.'}</p>
            <button class="iv-btn">${l ? 'Guardar cambios' : pendientes.length ? 'Crear y agregar ' + cantidadPlanes(pendientes.length) : 'Crear lista'}</button>
        </form>`
        );
        el('form-lista').elements.nombre.focus();
    }

    function elegirLista(ids) {
        pendientes = ids;
        abrir(
            'Agregar a una lista',
            `<p class="iv-muted">${cantidadPlanes(ids.length)}</p><div class="grid gap-2">
            ${datos.listas
                .map((l) => {
                    const ya = l.ids.filter((id) => ids.includes(id)).length === ids.length;
                    return `<button class="iv-btn-light justify-start text-left disabled:opacity-60" data-g="destino" data-id="${l.id}" ${ya ? 'disabled' : ''}>
                    ${insigniaLista(l)}<span class="min-w-0 break-words">${seguro(l.nombre)}<small class="block">${privacidad(l)}</small></span>${ya ? icono('check', 'ml-auto size-5 shrink-0') : ''}</button>`;
                })
                .join('')}
            <button data-g="crear-con-eventos" class="iv-btn mt-1">${icono('mas')} Nueva lista</button></div>`
        );
    }

    function compartir(l, e) {
        const url = new URL(
            e ? ruta('evento', e.id_evento) : ruta('lista') + '&token=' + l.token,
            location.href
        ).href;
        const titulo = e ? e.titulo : l.nombre;
        const publico = e || Number(l.publica);
        abrir(
            e ? 'Compartir evento' : 'Compartir lista',
            `<p class="iv-muted break-words">${seguro(titulo)}</p>
            ${e ? '' : `<p class="text-sm">${privacidad(l)} · Solo se muestran eventos públicos aprobados. Cualquier persona con el enlace podrá verlos.</p>`}
            <div class="grid gap-2">
            ${
                publico
                    ? `<label class="iv-label">Enlace<input id="enlace-lista" class="iv-input" readonly value="${seguro(url)}"></label>
                ${opcion('copiar', 0, 'compartir', 'Copiar enlace')}
                ${opcion('whatsapp', 0, 'comunidad', 'WhatsApp')}
                ${navigator.share ? opcion('nativo', 0, 'compartir', 'Compartir con otras apps') : ''}`
                    : `<button class="iv-btn" data-g="publicar" data-id="${l.id}">Activar enlace</button>`
            }
            ${e ? '' : opcion('previa', l.id, 'ojo', 'Ver como visitante') + (publico ? opcion('revocar', l.id, 'bloqueo', 'Revocar enlace') : '')}
            </div>`
        );
    }

    function avisoEvento(e) {
        const id = e.id_evento;
        abrir(
            'Recordatorio',
            `<p class="iv-muted break-words">${seguro(e.titulo)} · ${seguro(fechaCatalogo(e))}</p>
            <p class="text-sm">${datos.avisosActivos ? 'Vas a recibir un aviso al entrar a iVento dentro del plazo elegido, antes del evento.' : 'Los avisos están desactivados. Activá los recordatorios en tu perfil para recibirlos.'}
            ${!e.favorito ? 'Al elegir un plazo también guardás este evento.' : ''}
            ${['voy', 'interesa'].includes(e.participacion) ? 'Sin un plazo personalizado se mantiene el aviso de participación de un día.' : ''}</p>
            <div class="grid gap-2">${[168, 24, 2, 0]
                .map(
                    (
                        h
                    ) => `<button class="iv-btn-light justify-start" data-g="plazo" data-id="${id}" data-horas="${h}" aria-pressed="${e.recordatorio === h}">
                ${icono(e.recordatorio === h ? 'check' : 'reloj')} ${plazosGuardados[h] || 'Sin recordatorio personalizado'}</button>`
                )
                .join('')}</div>`
        );
    }

    async function guardar(accion, id, campos, mensaje) {
        await api(accion, id, campos);
        if (dialogo.open) dialogo.close();
        await cargar();
        if (!lista && vista === 'lista') {
            vista = 'listas';
            history.replaceState({}, '', enlace(vista));
        }
        seleccion = null;
        pendientes = [];
        dibujar();
        if (mensaje) aviso(mensaje);
    }

    function ofrecerDeshacer(e, listaId) {
        aviso(listaId ? 'Evento quitado de la lista.' : 'Evento quitado de Guardados.');
        const boton = document.createElement('button');
        boton.className = 'iv-chip ml-2';
        boton.textContent = 'Deshacer';
        boton.addEventListener('click', () =>
            procesar(async () => {
                if (listaId)
                    await guardar('lista-evento', e.id_evento, { lista: listaId }, 'Evento restaurado.');
                else if (proximo(e) && e.recordatorio)
                    await guardar(
                        'aviso-guardado',
                        e.id_evento,
                        { horas: e.recordatorio },
                        'Evento y recordatorio restaurados.'
                    );
                else await guardar('favorito', e.id_evento, { activo: true }, 'Evento restaurado.');
            })
        );
        el('aviso').append(boton);
    }

    async function procesar(tarea) {
        if (ocupada) return;
        ocupada = true;
        try {
            await tarea();
        } catch (error) {
            if (error.name === 'AbortError') return;
            if (dialogo.open && el('estado-lista')) el('estado-lista').textContent = error.message;
            else aviso(error.message);
        } finally {
            ocupada = false;
        }
    }

    async function pulsar(b) {
        const { g, v, horas } = b.dataset,
            id = Number(b.dataset.id);
        const l = obtenerLista(id),
            e = indice.get(id);
        switch (g) {
            case 'vista':
            case 'lista':
            case 'previa':
                if (dialogo.open) dialogo.close();
                cambiar(g === 'vista' ? v : g, id);
                break;
            case 'limpiar':
                contenido.querySelector('.iv-saved-filters').scrollLeft = 0;
                busqueda = '';
                el('buscar-guardados').value = '';
                filtro = 'todos';
                mostrarEventos();
                break;
            case 'filtro':
                filtro = v;
                mostrarEventos();
                break;
            case 'seleccionar':
                seleccion = seleccion ? null : new Set();
                mostrarEventos();
                break;
            case 'marcar':
                if (seleccion.has(id)) seleccion.delete(id);
                else if (seleccion.size === 100) return aviso('Podés seleccionar hasta 100 eventos.');
                else seleccion.add(id);
                b.setAttribute('aria-pressed', String(seleccion.has(id)));
                b.innerHTML = seleccion.has(id)
                    ? icono('check') + ' Seleccionado'
                    : icono('mas') + ' Seleccionar';
                barra(filtrados().length);
                break;
            case 'agregar':
                elegirLista(id ? [id] : [...seleccion]);
                break;
            case 'destino':
                await guardar(
                    'lista-agregar',
                    id,
                    { eventos: pendientes },
                    'Selección agregada a la lista.'
                );
                break;
            case 'quitar': {
                const destino = lista.id;
                await guardar('lista-evento', id, { lista: destino, quitar: true });
                ofrecerDeshacer(e, destino);
                break;
            }
            case 'favorito':
                await guardar(
                    'favorito',
                    id,
                    { activo: !e.favorito },
                    e.favorito ? '' : 'Evento guardado.'
                );
                if (e.favorito) ofrecerDeshacer(e);
                break;
            case 'nueva':
                pendientes = [];
                editar();
                break;
            case 'crear-con-eventos':
                editar();
                break;
            case 'editar':
                pendientes = [];
                editar(l);
                break;
            case 'menu':
                abrir(
                    l.nombre,
                    `<div class="grid gap-2">${opcion('editar', id, 'lapiz', 'Renombrar y editar')}${opcion('compartir', id, 'compartir', 'Compartir lista')}${opcion('previa', id, 'ojo', 'Ver como visitante')}${opcion('eliminar', id, 'cerrar', 'Eliminar lista')}</div>`
                );
                break;
            case 'eliminar':
                abrir(
                    '¿Eliminar esta lista?',
                    `<p class="iv-muted break-words">Se borrará «${seguro(l.nombre)}» junto con su enlace. Tus favoritos y otras listas se mantienen.</p>
                    <div class="flex flex-wrap gap-2"><button class="iv-btn-light" data-g="menu" data-id="${id}">Cancelar</button>
                    <button class="iv-btn" data-g="confirmar" data-id="${id}">Eliminar lista</button></div>`
                );
                break;
            case 'confirmar':
                await guardar('lista-eliminar', id, {}, 'Lista eliminada.');
                break;
            case 'compartir':
                compartir(l);
                break;
            case 'evento':
                compartir(null, e);
                break;
            case 'publicar':
            case 'revocar':
                await guardar('lista-compartir', id, { publica: g === 'publicar' });
                if (g === 'publicar') compartir(obtenerLista(id));
                else aviso('Lista privada. El enlace anterior dejó de funcionar.');
                break;
            case 'copiar': {
                const campo = el('enlace-lista');
                try {
                    await navigator.clipboard.writeText(campo.value);
                    el('estado-lista').textContent = 'Enlace copiado.';
                } catch {
                    campo.select();
                    el('estado-lista').textContent = 'Copiá el enlace seleccionado.';
                }
                break;
            }
            case 'whatsapp':
                window.open(
                    'https://wa.me/?text=' + encodeURIComponent(el('enlace-lista').value),
                    '_blank',
                    'noopener,noreferrer'
                );
                break;
            case 'nativo':
                await navigator.share({ url: el('enlace-lista').value });
                break;
            case 'aviso':
                avisoEvento(e);
                break;
            case 'plazo':
                await guardar(
                    'aviso-guardado',
                    id,
                    { horas: Number(horas) },
                    Number(horas) ? 'Recordatorio guardado.' : 'Recordatorio personalizado desactivado.'
                );
                break;
        }
    }

    await cargar();
    leerRuta();
    window.addEventListener('popstate', () => {
        if (dialogo.open) dialogo.close();
        leerRuta();
    });
    contenido.addEventListener('input', (ev) => {
        if (ev.target.id !== 'buscar-guardados') return;
        busqueda = ev.target.value;
        mostrarEventos();
    });
    contenido.addEventListener(
        'toggle',
        (ev) => {
            const grupo = ev.target.dataset.grupoGuardado;
            if (grupo && filtro === 'todos' && !busqueda) abiertos.set(grupo, ev.target.open);
        },
        true
    );
    document.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-g]');
        if (!b || b.disabled || (b.tagName === 'A' && (ev.ctrlKey || ev.metaKey || ev.shiftKey))) return;
        ev.preventDefault();
        procesar(() => pulsar(b));
    });
    dialogo.addEventListener('submit', (ev) => {
        const form = ev.target;
        if (form.id !== 'form-lista') return;
        ev.preventDefault();
        const campos = Object.fromEntries(new FormData(form));
        const id = form.dataset.id;
        if (!id && pendientes.length) campos.eventos = pendientes;
        procesar(() =>
            guardar(id ? 'lista-editar' : 'lista', id, campos, id ? 'Lista actualizada.' : 'Lista creada.')
        );
    });
}
