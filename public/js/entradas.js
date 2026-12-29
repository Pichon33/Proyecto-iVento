'use strict';

const estadosEntrada = {
    proxima: 'Disponible',
    hoy: 'Es hoy',
    usada: 'Utilizada',
    vencida: 'Vencida',
    cancelada: 'Evento cancelado',
    inactiva: 'En revisión',
};
const vistasEntrada = {
    todas: ['Todas', 'entrada'],
    proximas: ['Próximas', 'calendario'],
    hoy: ['Hoy', 'reloj'],
    usada: ['Utilizadas', 'check'],
    vencida: ['Vencidas', 'reloj'],
    cancelada: ['Canceladas', 'cerrar'],
    historial: ['Historial', 'calendario'],
};
const habilitada = (t) => ['proxima', 'hoy'].includes(t.situacion) && Boolean(t.token);
const lugarEntrada = (t) =>
    [t.nombre_lugar, t.ciudad].filter(Boolean).join(' · ') || t.direccion || 'Lugar por confirmar';
const importeEntrada = (t) =>
    t.modo === 'demostracion'
        ? `$ ${Number(t.importe).toLocaleString('es-UY')} UYU · Demostración, sin cobro real`
        : 'Entrada gratuita';
const estadoVisual = (t) =>
    `<span class="iv-ticket-status" data-tipo="${t.situacion}">${estadosEntrada[t.situacion]}</span>`;
const fechaPase = (s) =>
    s
        ? new Date(s.replace(' ', 'T')).toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' })
        : '';
const normalizarEntrada = (s) =>
    s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
function filtrarEntradas(filas, vista, texto) {
    const q = normalizarEntrada(texto);
    return filas.filter((t) => {
        if ((vista === 'proximas' && !habilitada(t)) || (vista === 'historial' && habilitada(t)))
            return false;
        if (!['todas', 'proximas', 'historial'].includes(vista) && vista !== t.situacion) return false;
        return (
            !q ||
            normalizarEntrada(
                [t.titulo, t.nombre_lugar, t.ciudad, t.direccion, t.categoria].join(' ')
            ).includes(q)
        );
    });
}

function cuentaEntrada(t, ahora, hoy) {
    if (t.inicio <= ahora) return 'En curso';
    const dias = Math.round((Date.parse(t.fecha) - Date.parse(hoy)) / 86400000);
    if (dias > 1) return `Faltan ${dias} días`;
    if (dias === 1) return 'Mañana';
    const minutos = Math.ceil((t.inicio - ahora) / 60);
    return (
        'Hoy · ' + (minutos >= 60 ? `${Math.floor(minutos / 60)} h ${minutos % 60} min` : `${minutos} min`)
    );
}

function calendarioEntrada(t) {
    const escapar = (s) =>
        s
            .replace(/\\/g, '\\\\')
            .replace(/\r?\n/g, '\\n')
            .replace(/[,;]/g, (c) => '\\' + c);
    const fecha = (ms) =>
        new Date(ms)
            .toISOString()
            .replace(/[-:]/g, '')
            .replace(/\.\d+Z/, 'Z');
    // RFC 5545 limita cada línea a 75 bytes. Evitar cortar caracteres acentuados.
    function plegar(linea) {
        let s = '',
            n = 0;
        const encoder = new TextEncoder();
        for (const c of linea) {
            const largo = encoder.encode(c).length;
            if (n + largo > 75) {
                s += '\r\n ';
                n = 1;
            }
            s += c;
            n += largo;
        }
        return s;
    }
    const datos = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//iVento//Entradas//ES',
        'BEGIN:VEVENT',
        'UID:ivento-evento-' + t.id_evento + '@' + location.hostname,
        'DTSTAMP:' + fecha(Date.now()),
        'DTSTART:' + fecha(t.inicio * 1000),
    ];
    if (t.hora_fin && t.fin > t.inicio) datos.push('DTEND:' + fecha(t.fin * 1000));
    datos.push(
        'SUMMARY:' + escapar(t.titulo),
        'LOCATION:' + escapar(lugarEntrada(t)),
        'URL:' + new URL(ruta('evento', t.id_evento), location.href).href,
        'END:VEVENT',
        'END:VCALENDAR',
        ''
    );
    return datos.map(plegar).join('\r\n');
}

function descargarPase(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function entradas() {
    const el = (id) => document.getElementById(id);
    const boton = (a, id, s, t, clase = 'iv-btn-light') =>
        `<button type="button" class="${clase}" data-pase="${a}" data-id="${id}">${icono(s, 'size-4 shrink-0')} ${seguro(t)}</button>`;
    const link = (url, s, t, externo = false) =>
        `<a class="iv-btn-light" href="${seguro(url)}" ${externo ? 'target="_blank" rel="noopener noreferrer"' : ''}>${icono(s, 'size-4')} ${t}</a>`;
    const menu = (t) =>
        `<button type="button" class="iv-ticket-options" aria-label="Opciones de ${seguro(t.titulo)}" data-pase="menu" data-id="${t.id_evento}">•••</button>`;
    const encontrar = (id) => filas.find((t) => t.id_evento === Number(id));
    const reloj = () => Math.floor(Date.now() / 1000) + ajuste;
    let filas = [],
        hoy,
        ajuste = 0,
        vista = 'todas',
        q = '',
        actual = null,
        pantalla = null,
        consultando = false;
    let abierto = false;

    function destacar(t) {
        return `<article class="iv-ticket-hero ${t.situacion === 'hoy' ? 'iv-ticket-today' : ''}">
            <img src="${portadaCatalogo(t)}" alt="">
            <div class="relative flex items-start justify-between gap-2">
                <span class="iv-ticket-count">${icono('reloj', 'size-4')}<span id="cuenta-entrada">${cuentaEntrada(t, reloj(), hoy)}</span></span>
                ${menu(t)}
            </div>
            <div class="relative mt-10">
                <h2 class="m-0 mb-3 break-words text-2xl font-bold sm:text-3xl">${seguro(t.titulo)}</h2>
                <div class="iv-ticket-meta">${icono('calendario', 'size-4')}${seguro(fechaCatalogo(t))}</div>
                <div class="iv-ticket-meta">${icono('pin', 'size-4')}<span class="break-words">${seguro(lugarEntrada(t))}</span></div>
                <div class="iv-ticket-meta">${icono('entrada', 'size-4')}${seguro(importeEntrada(t))}</div>
                <div class="mt-5 flex flex-wrap gap-2">
                    ${boton('qr', t.id_evento, 'entrada', 'Mostrar mi entrada', 'iv-btn max-sm:w-full')}
                    <a class="iv-ticket-link" href="${ruta('evento', t.id_evento)}">Ver evento ${icono('flecha', 'size-4')}</a>
                </div>
            </div>
        </article>`;
    }

    function ticket(t) {
        const dia = new Date(t.fecha + 'T12:00:00').toLocaleDateString('es-UY', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
        return `<article class="iv-ticket">
            <div class="iv-ticket-photo"><img src="${portadaCatalogo(t)}" alt="" loading="lazy">${estadoVisual(t)}</div>
            <div class="flex-1 p-4">
                <h3 class="m-0 mb-2 break-words text-lg font-bold">${seguro(t.titulo)}</h3>
                <div class="iv-ticket-meta">${icono('pin', 'size-4')}<span class="min-w-0 break-words">${seguro(lugarEntrada(t))}</span></div>
                <div class="my-4 grid grid-cols-[1fr_auto] gap-3 text-sm">
                    <strong><small>Fecha</small>${seguro(dia)}</strong>
                    <strong><small>Hora</small>${seguro(t.hora.slice(0, 5))}</strong>
                </div>
                <span class="iv-muted text-xs">${seguro(importeEntrada(t))}</span>
            </div>
            <div class="iv-ticket-tear"></div>
            <div class="flex gap-2 p-3">
                ${habilitada(t) ? boton('qr', t.id_evento, 'entrada', 'Mostrar QR', 'iv-btn flex-1') : boton('menu', t.id_evento, 'ojo', 'Ver detalles', 'iv-btn-light flex-1')}
                ${habilitada(t) ? menu(t) : t.visible ? `<a class="iv-icon" aria-label="Ver evento" href="${ruta('evento', t.id_evento)}">${icono('flecha')}</a>` : ''}
            </div>
        </article>`;
    }

    function dibujar() {
        const contar = (v) => filtrarEntradas(filas, v, '').length;
        const nav = (v, estilo, nombre = '') => {
            const [t, s] = vistasEntrada[v];
            return `<a href="${ruta('entradas')}&vista=${v}" data-pase="vista" data-v="${v}" class="${estilo}" ${vista === v ? 'aria-current="page"' : ''}>
                ${icono(s)}<span>${nombre || t}</span><strong>${contar(v)}</strong></a>`;
        };
        contenido.innerHTML = `<header class="mb-4 flex items-center justify-between gap-2">
            <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Mis entradas</h1>
            <a class="iv-btn-light px-3" href="${ruta('eventos')}">${icono('brujula', 'size-4')}<span class="hidden sm:inline">Explorar eventos</span><span class="sm:hidden">Eventos</span></a></header>
            <div class="grid items-start gap-4 lg:grid-cols-[minmax(250px,1fr)_3fr] lg:gap-6">
                <aside class="iv-panel sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-auto p-3 lg:block">
                    <nav aria-label="Mis entradas">${['todas', 'proximas', 'hoy', 'usada', 'historial'].map((v) => nav(v, 'iv-saved-link', v === 'hoy' ? 'Para hoy' : '')).join('')}</nav>
                    <div class="iv-ticket-tip">${icono('escudo', 'size-5')}<span>Tu entrada es de uso único. Mostrá el código solo al personal de acceso.</span></div>
                </aside>
                <section class="min-w-0">
                    <div class="iv-saved-stats">${nav('todas', 'iv-saved-stat', 'Mis entradas')}${nav('proximas', 'iv-saved-stat')}${nav('usada', 'iv-saved-stat')}</div>
                    ${
                        filas.length
                            ? `<div id="destacada"></div>
                        <label class="relative block">${icono('buscar', 'absolute left-3 top-1/2 -translate-y-1/2 size-5 text-violet-600 dark:text-iv-accent')}
                        <input type="search" id="buscar-entradas" class="iv-input pl-11" value="${seguro(q)}" placeholder="Buscar evento, lugar o ciudad" aria-label="Buscar evento, lugar o ciudad"></label>
                        <div class="iv-saved-filters mb-2" id="filtros-entradas">${Object.entries(
                            vistasEntrada
                        )
                            .map(
                                ([v, [t]]) =>
                                    `<button class="iv-chip" data-pase="vista" data-v="${v}" aria-pressed="${vista === v}">${t}</button>`
                            )
                            .join('')}</div>
                        <div id="tickets"></div>`
                            : vacioBruno(
                                  'Todavía no tenés entradas',
                                  'Elegí un evento y obtené tu entrada desde su sección de acceso.'
                              )
                    }
                </section>
            </div>`;
        if (filas.length) {
            resultados();
            const barra = el('filtros-entradas');
            const activo = barra.querySelector('[aria-pressed=true]');
            if (activo) barra.scrollLeft = activo.offsetLeft - barra.offsetLeft - 16;
        }
    }

    const rejilla = (lista) =>
        `<div class="grid gap-4 sm:grid-cols-2 ${lista.length >= 3 ? 'min-[1200px]:grid-cols-3' : ''}">${lista.map(ticket).join('')}</div>`;
    function resultados() {
        const lista = filtrarEntradas(filas, vista, q);
        const activas = lista.filter(habilitada),
            viejas = lista.filter((t) => !habilitada(t)).reverse();
        const primera = vista === 'todas' && !q ? activas.shift() : null;
        el('destacada').innerHTML = primera ? destacar(primera) : '';
        el('tickets').innerHTML = !lista.length ? vacioEntradas() : activaTitulo() + historico();
        function activaTitulo() {
            if (!activas.length) return '';
            return `<h2 class="iv-section-title mt-3 text-lg">${primera ? 'Otras entradas' : vista === 'hoy' ? 'Para hoy' : 'Próximas entradas'}</h2>${rejilla(activas)}`;
        }
        function historico() {
            if (!viejas.length) return '';
            if (vista !== 'todas' || q) return rejilla(viejas);
            return `<details id="historial-entradas" class="iv-saved-group mt-4" ${abierto ? 'open' : ''}>
                <summary>${icono('reloj')} Historial <small>${viejas.length}</small>${icono('flecha', 'ml-auto size-4')}</summary>
                <div class="mt-3">${rejilla(viejas)}</div></details>`;
        }
    }
    function vacioEntradas() {
        return `<div class="iv-empty iv-empty-bruno"><img src="public/img/bruno.webp" alt="" width="100" height="100"><div>
            <p class="iv-empty-title">${q ? 'No encontramos esa entrada' : 'No tenés entradas en esta sección'}</p>
            ${boton('limpiar', 0, 'volver', 'Ver todas', 'iv-btn-light mt-3')}</div></div>`;
    }

    function opciones(t) {
        liberarPantalla();
        dialogo.scrollTop = 0;
        const punto = t.lat != null && t.lng != null ? Number(t.lat) + ',' + Number(t.lng) : '';
        modal(`<section class="iv-saved-dialog iv-ticket-menu">
            <h2 class="iv-section-title mr-10 break-words">${seguro(t.titulo)}</h2>${estadoVisual(t)}
            <p class="iv-ticket-meta">${icono('calendario', 'size-4')}${seguro(fechaCatalogo(t))}</p>
            <p class="iv-ticket-meta">${icono('pin', 'size-4')}<span class="break-words">${seguro(lugarEntrada(t))}</span></p>
            <div class="iv-ticket-booking">
                <strong>Entrada #${t.id}</strong>
                <span>${seguro(importeEntrada(t))}</span>
                <span>Emitida el ${seguro(fechaPase(t.emitida))}</span>
                ${t.usada ? `<span>Validada el ${seguro(fechaPase(t.usada))}</span>` : ''}
                ${t.fecha_fin ? `<span>Finaliza el ${seguro(fechaPase(t.fecha_fin + ' ' + (t.hora_fin || '23:59:59')))}</span>` : ''}
            </div>
            <div class="grid gap-2">
                ${
                    habilitada(t)
                        ? boton('qr', t.id_evento, 'entrada', 'Mostrar QR', 'iv-btn') +
                          boton('pdf', t.id_evento, 'entrada', 'Descargar PDF') +
                          boton('calendario', t.id_evento, 'calendario', 'Agregar al calendario')
                        : ''
                }
                ${t.visible ? link(ruta('evento', t.id_evento), 'ojo', 'Ver evento') : ''}
                ${
                    punto
                        ? link(ruta('mapa', t.id_evento), 'mapa', 'Ver en el mapa') +
                          `<div class="grid gap-2 sm:grid-cols-2">${link('https://www.google.com/maps/dir/?api=1&destination=' + punto, 'ubicacion', 'Google Maps', true)}
                    ${link('https://waze.com/ul?ll=' + punto + '&navigate=yes', 'pin', 'Waze', true)}</div>`
                        : ''
                }
            </div>
            <p id="pase-error" role="status" class="iv-muted m-0"></p>
        </section>`);
    }

    async function mantenerPantalla() {
        if (pantalla || document.hidden || !actual || !navigator.wakeLock) return;
        try {
            const bloqueo = await navigator.wakeLock.request('screen');
            if (!actual || document.hidden || pantalla) {
                await bloqueo.release();
                return;
            }
            pantalla = bloqueo;
            bloqueo.addEventListener('release', () => {
                if (pantalla === bloqueo) pantalla = null;
            });
        } catch {
            /* El sistema puede denegar el permiso para ahorrar batería. */
        }
    }
    function liberarPantalla() {
        actual = null;
        pantalla?.release().catch(() => {});
        pantalla = null;
    }
    function mostrarQR(t) {
        if (!habilitada(t)) {
            opciones(t);
            return;
        }
        actual = t.id_evento;
        modal(`<section class="iv-saved-dialog iv-ticket-full">
            <div class="iv-ticket-pass">
                <div class="iv-ticket-brand"><img src="public/img/ivento-horizontal.png" alt="iVento"></div>
                <h2 class="mb-1 mt-3 break-words text-xl font-bold">${seguro(t.titulo)}</h2>
                <div class="iv-muted">${seguro(fechaCatalogo(t))}</div>
                <div class="iv-muted break-words">${seguro(lugarEntrada(t))}</div>
                <div id="pase-qr"></div>
                <div class="iv-ticket-status" data-tipo="proxima">${icono('check', 'size-4')} Entrada válida</div>
                <p class="iv-muted my-2">${seguro(importeEntrada(t))}</p>
                <details class="mb-3">
                    <summary class="cursor-pointer py-2 text-sm font-semibold">Ver código manual</summary>
                    <div class="flex items-center gap-2">
                        <input aria-label="Código de entrada" id="codigo-manual" class="iv-input min-w-0 font-mono text-sm" readonly value="${seguro(t.token)}">
                        ${boton('copiar', t.id_evento, 'entrada', 'Copiar')}
                    </div>
                </details>
                ${boton('pdf', t.id_evento, 'entrada', 'Descargar entrada en PDF', 'iv-btn w-full')}
                <p class="iv-muted mb-0 mt-3 text-xs">Uso único. Mostrá el código solo al personal de acceso.</p>
                <p id="pase-error" role="status" class="iv-muted m-0"></p>
                <p id="pase-conexion" role="status" class="iv-muted m-0"></p>
            </div>
        </section>`);
        const zona = el('pase-qr');
        zona.innerHTML = matrizEntrada(t.token).createSvgTag({ cellSize: 8, margin: 32, scalable: true });
        const svg = zona.querySelector('svg');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'QR de la entrada');
        dialogo.scrollTop = 0;
        mantenerPantalla();
    }

    function guardarVista() {
        history.replaceState(
            { ...history.state, pases: { q, abierto, y: window.scrollY, uid: sesion.usuario.id } },
            ''
        );
    }
    function cambiar(v) {
        const destino = ruta('entradas') + (v === 'todas' ? '' : '&vista=' + v);
        if (vista !== v) {
            guardarVista();
            history.pushState({}, '', destino);
        }
        vista = v;
        dibujar();
    }
    function restaurar() {
        const params = new URLSearchParams(location.search);
        const anterior = history.state?.pases;
        const estado = anterior?.uid === sesion.usuario.id ? anterior : {};
        q = estado.q || '';
        abierto = estado.abierto ?? !filas.some(habilitada);
        vista = Object.hasOwn(vistasEntrada, params.get('vista')) ? params.get('vista') : 'todas';
        dibujar();
        window.scrollTo(0, estado.y || 0);
        if (params.has('id')) {
            const t = encontrar(params.get('id'));
            if (t) mostrarQR(t);
            else aviso('No encontramos esa entrada en tu cuenta.');
        }
    }

    async function cargar(id = '') {
        const d = await api('entradas', id);
        ajuste = d.ahora - Math.floor(Date.now() / 1000);
        hoy = d.hoy;
        if (id) {
            const i = filas.findIndex((t) => t.id_evento === id);
            if (i >= 0) filas[i] = d.entradas[0];
        } else filas = d.entradas;
    }
    async function actualizar(completo = false) {
        if (consultando || document.hidden) return;
        consultando = true;
        const id = actual;
        const antes = encontrar(id);
        const respaldo = JSON.stringify(filas);
        try {
            await cargar(completo ? '' : id || '');
            if (respaldo !== JSON.stringify(filas)) {
                if (antes && habilitada(antes) && !filas.some(habilitada)) abierto = true;
                const buscar = document.activeElement === el('buscar-entradas');
                dibujar();
                if (buscar) el('buscar-entradas')?.focus({ preventScroll: true });
            }
            if (id && id === actual) {
                const t = encontrar(id);
                if (!t) {
                    dialogo.close();
                    aviso('Esta entrada ya no está disponible.');
                } else if (JSON.stringify(antes) !== JSON.stringify(t)) mostrarQR(t);
                else if (el('pase-conexion')) el('pase-conexion').textContent = '';
            }
        } catch (error) {
            if (error.status === 401 || error.status === 404) {
                filas = error.status === 401 ? [] : filas.filter((t) => t.id_evento !== id);
                if (dialogo.open) dialogo.close();
                dibujar();
                aviso(error.message);
            } else if (id && id === actual && el('pase-conexion')) {
                el('pase-conexion').textContent =
                    'No pudimos actualizar el estado. Volvemos a intentar en unos segundos.';
            }
        } finally {
            consultando = false;
        }
    }
    async function pdf(t) {
        const logo = new Image();
        logo.src = 'public/img/ivento-horizontal.png';
        await logo.decode();
        descargarPase(
            crearPdfEntrada(t, document.createElement('canvas'), logo),
            `iVento-entrada-${t.id}.pdf`
        );
    }
    async function accionar(b) {
        const a = b.dataset.pase;
        if (a === 'vista') {
            cambiar(b.dataset.v);
            return;
        }
        if (a === 'limpiar') {
            q = '';
            cambiar('todas');
            return;
        }
        const id = Number(b.dataset.id);
        const t = encontrar(id);
        if (!t) return;
        if (a === 'menu' || !habilitada(t)) {
            opciones(t);
            return;
        }
        if (a === 'qr') {
            mostrarQR(t);
            actualizar();
        } else if (a === 'copiar') {
            try {
                await navigator.clipboard.writeText(t.token);
                el('pase-error').textContent = 'Código copiado.';
            } catch {
                el('codigo-manual')?.select();
                el('pase-error').textContent = 'Copiá el código seleccionado.';
            }
        } else if (a === 'calendario') {
            descargarPase(
                new Blob([calendarioEntrada(t)], { type: 'text/calendar;charset=utf-8' }),
                `iVento-evento-${id}.ics`
            );
        } else if (a === 'pdf') await pdf(t);
    }

    await cargar();
    restaurar();
    contenido.addEventListener('input', (ev) => {
        if (ev.target.id !== 'buscar-entradas') return;
        q = ev.target.value;
        resultados();
    });
    contenido.addEventListener(
        'toggle',
        (ev) => {
            if (ev.target.id === 'historial-entradas') abierto = ev.target.open;
        },
        true
    );
    document.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-pase]');
        if (!b) {
            if (ev.target.closest('a[href]')) guardarVista();
            return;
        }
        if (b.disabled || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        b.disabled = true;
        try {
            await accionar(b);
        } catch (error) {
            const msg =
                b.dataset.pase === 'pdf' ? 'No pudimos generar el PDF. Volvé a intentar.' : error.message;
            if (dialogo.open && el('pase-error')) el('pase-error').textContent = msg;
            else aviso(msg);
        } finally {
            b.disabled = false;
        }
    });
    dialogo.addEventListener('close', () => {
        liberarPantalla();
        el('dialogo-contenido').replaceChildren();
        if (new URLSearchParams(location.search).has('id'))
            history.replaceState(history.state, '', ruta('entradas'));
    });
    window.addEventListener('pagehide', () => {
        guardarVista();
        liberarPantalla();
    });
    window.addEventListener('pageshow', (ev) => {
        if (ev.persisted) {
            if (dialogo.open) dialogo.close();
            actualizar(true);
        }
    });
    window.addEventListener('popstate', () => {
        if (dialogo.open) dialogo.close();
        restaurar();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            mantenerPantalla();
            actualizar(true);
        }
    });
    let ticks = 0;
    setInterval(() => {
        if (document.hidden) return;
        // Al vencer el pase, ocultar el código aunque se haya perdido la conexión.
        const pase = encontrar(actual);
        if (pase && habilitada(pase) && reloj() > pase.fin) {
            pase.situacion = 'vencida';
            delete pase.token;
            abierto = true;
            dibujar();
            opciones(pase);
        }
        const t = filas.find(habilitada);
        if (t && el('cuenta-entrada')) el('cuenta-entrada').textContent = cuentaEntrada(t, reloj(), hoy);
        if (++ticks % 12 === 0) actualizar(true);
        else if (actual) actualizar();
    }, 5000);
}
