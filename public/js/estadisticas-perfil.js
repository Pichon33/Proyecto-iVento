'use strict';

function estadisticasPerfil(d) {
    const l = d.logros;
    const opciones = [
        d.perfil.propio
            ? ['vistos', 'calendario', d.vistos, 'Eventos vistos']
            : ['asistencias', 'calendario', l.asistencias, 'Asistencias'],
        ['fotos', 'camara', d.fotosDisponibles, 'Fotos'],
        ['insignias', 'trofeo', l.insignias?.length, 'Insignias'],
        ['puntos', 'comunidad', l.puntos, 'Puntos'],
    ].filter(([, , total]) => total != null);
    if (!opciones.length) return '';
    return `<div class="iv-profile-stats" role="group" aria-label="Actividad en iVento" style="grid-template-columns:repeat(${opciones.length},minmax(0,1fr))">
        ${opciones
            .map(
                ([
                    tipo,
                    simbolo,
                    total,
                    titulo,
                ]) => `<button type="button" data-estadistica="${tipo}" aria-expanded="false" aria-controls="perfil-actividad">
            ${icono(simbolo)}<strong>${total}</strong><span>${titulo}</span>
        </button>`
            )
            .join('')}
    </div>
    <section class="iv-profile-card mt-3" id="perfil-actividad" aria-labelledby="actividad-titulo" hidden>
        <header class="iv-profile-card-heading">
            <h2 id="actividad-titulo" tabindex="-1"></h2>
            <button type="button" class="iv-profile-icon" aria-label="Cerrar detalle" data-cerrar-actividad>${icono('cerrar')}</button>
        </header>
        <div id="actividad-detalle" aria-live="polite"></div>
    </section>`;
}

function detalleLogros(tipo, l) {
    if (!l.valores) {
        if (tipo === 'insignias')
            return (
                l.insignias
                    .map(
                        (nombre) =>
                            `<div class="iv-profile-detail mb-2">${icono('trofeo')}${seguro(nombre)}</div>`
                    )
                    .join('') || vacio('Todavía no hay insignias.')
            );
        if (tipo === 'asistencias')
            return `<p class="iv-muted text-sm">Asistencias confirmadas · ${l.asistencias}</p>`;
        return `<div class="iv-profile-detail">${icono('estrella')}Nivel ${l.nivel} · ${l.puntos} puntos</div>`;
    }
    if (tipo === 'insignias') {
        return `<div class="grid gap-2 sm:grid-cols-2">${l.metas
            .map((m) => {
                const ganada = m.actual >= m.objetivo;
                return `<div class="iv-profile-detail">
                ${icono(ganada ? 'trofeo' : 'estrella', 'size-6')}
                <div><strong>${seguro(m.nombre)}</strong>
                <small>${ganada ? 'Conseguida' : 'Pendiente'} · ${seguro(m.requisito)}</small></div>
                ${ganada ? icono('check', 'ml-auto size-5') : `<strong class="ml-auto shrink-0">${m.actual} / ${m.objetivo}</strong>`}
            </div>`;
            })
            .join('')}</div>`;
    }
    const fuentes = [
        ['asistencias', 'entrada', 'Asistencias'],
        ['creados', 'calendario', 'Eventos aprobados'],
        ['fotos', 'camara', 'Fotos visibles'],
    ];
    const asistencia = tipo === 'asistencias';
    const filas = fuentes
        .filter(([clave]) => !asistencia || clave === 'asistencias')
        .map(
            ([clave, simbolo, nombre]) =>
                `<div class="iv-profile-detail">${icono(simbolo)}<div><strong>${nombre}</strong>
            <small>${l[clave]} × ${l.valores[clave]} puntos</small></div>
            <strong class="ml-auto shrink-0">${l[clave] * l.valores[clave]} pts</strong></div>`
        )
        .join('');
    if (asistencia)
        return (
            filas +
            '<p class="iv-muted mb-0 text-sm">Se cuentan las asistencias confirmadas. Los eventos a los que asistió esta persona son privados.</p>'
        );
    return `<div class="grid gap-2 md:grid-cols-3">${filas}</div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div class="text-sm"><strong>${l.puntos} puntos · Nivel ${l.nivel}</strong>
            <p class="iv-muted mb-0 mt-1 text-xs">${100 - (l.puntos % 100)} puntos para el nivel ${l.nivel + 1}</p></div>
            <a class="iv-btn-light" href="${ruta('comunidad')}">Ver ranking ${icono('flecha', 'size-4')}</a>
        </div>`;
}

function listadoActividad(tipo, propio, datos, numero) {
    const fotos = tipo === 'fotos';
    const nota = fotos
        ? propio
            ? 'Fotos visibles en eventos a los que tenés acceso.'
            : 'Solo se muestran fotos de eventos públicos.'
        : 'Solo vos podés ver este historial. Los eventos más recientes aparecen primero.';
    let html = `<p class="iv-muted mt-0 mb-3 text-sm">${nota}</p>`;
    if (!datos.items.length) {
        const mensaje = fotos
            ? propio
                ? 'Podés compartir fotos desde la página de un evento.'
                : 'No hay fotos públicas.'
            : 'Cuando abras un evento, lo vas a encontrar acá.';
        html += vacio(numero > 1 ? 'No hay más resultados.' : mensaje);
        if (propio && numero === 1)
            html += `<a class="iv-btn-light mt-3" href="${ruta('eventos')}">Explorar eventos</a>`;
    } else if (fotos) {
        html += `<div class="grid grid-cols-2 gap-3 sm:grid-cols-3">${datos.items
            .map(
                (f, i) => `
            <div class="min-w-0">
                <button type="button" class="block w-full cursor-zoom-in overflow-hidden rounded-xl border-0 bg-transparent p-0 focus-visible:outline-violet-500" data-foto-perfil="${i}" aria-label="Ampliar foto de ${seguro(f.titulo)}">
                    <img class="block aspect-[4/3] w-full object-cover" src="${imagenSegura(f.imagen)}" alt="${seguro(f.descripcion || f.titulo)}" loading="lazy">
                </button>
                <a class="iv-profile-row" href="${ruta('evento', f.id_evento)}"><span><strong>${seguro(f.titulo)}</strong></span>${icono('flecha', 'size-4')}</a>
            </div>`
            )
            .join('')}</div>`;
    } else {
        html += datos.items
            .map(
                (e) => `<a class="iv-profile-row" href="${ruta('evento', e.id_evento)}">
            ${icono('calendario')}<span><strong>${seguro(e.titulo)}</strong>
            <small>${e.ciudad ? seguro(e.ciudad) + ' · ' : ''}Visto el ${seguro(e.fecha.split('-').reverse().join('/'))}</small></span>
            ${icono('flecha', 'size-4')}</a>`
            )
            .join('');
    }
    if (numero > 1 || datos.hayMas) {
        html += `<div class="mt-3 flex items-center justify-center gap-3 text-sm">
            ${numero > 1 ? `<button type="button" class="iv-profile-icon" data-pagina-actividad="${numero - 1}" aria-label="Página anterior">${icono('volver')}</button>` : ''}
            Página ${numero}
            ${datos.hayMas ? `<button type="button" class="iv-profile-icon" data-pagina-actividad="${numero + 1}" aria-label="Página siguiente">${icono('flecha')}</button>` : ''}
        </div>`;
    }
    return html;
}

// El perfil puede volver a dibujarse al guardar intereses o preferencias.
let controlesActividad;
function iniciarEstadisticas(d) {
    controlesActividad?.abort();
    controlesActividad = new AbortController();
    const { signal } = controlesActividad;
    const barra = document.querySelector('.iv-profile-stats');
    if (!barra) return;
    const botones = Array.from(barra.querySelectorAll('[data-estadistica]'));
    const panel = document.getElementById('perfil-actividad');
    const titulo = document.getElementById('actividad-titulo');
    const detalle = document.getElementById('actividad-detalle');
    let activo,
        solicitud = 0,
        fotos = [];

    async function mostrar(enfocar = false) {
        const consultaActual = ++solicitud;
        const params = new URLSearchParams(location.search);
        const tipo = params.get('actividad');
        const numero = Number(params.get('hoja')) || 1;
        const anterior = activo;
        activo = botones.find((b) => b.dataset.estadistica === tipo);
        for (const b of botones) b.setAttribute('aria-expanded', String(b === activo));
        panel.hidden = !activo;
        fotos = [];
        detalle.replaceChildren();
        if (!activo) {
            anterior?.focus({ preventScroll: true });
            return;
        }
        titulo.textContent = activo.querySelector('span').textContent;
        if (enfocar) titulo.focus({ preventScroll: true });
        if (!['vistos', 'fotos'].includes(tipo)) {
            detalle.innerHTML = detalleLogros(tipo, d.logros);
        } else {
            detalle.textContent = 'Cargando…';
            try {
                const datos = await api('actividad-perfil', d.perfil.id_usuario, undefined, {
                    tipo,
                    pagina: numero,
                    vista: d.vistaPrevia ? 'visitante' : '',
                });
                if (signal.aborted || solicitud !== consultaActual) return;
                if (tipo === 'fotos') fotos = datos.items;
                detalle.innerHTML = listadoActividad(tipo, d.perfil.propio, datos, numero);
            } catch (error) {
                if (signal.aborted || solicitud !== consultaActual) return;
                detalle.innerHTML =
                    vacio('No se pudo cargar el detalle.', error.message) +
                    '<button class="iv-btn-light mt-3" type="button" data-reintentar>Reintentar</button>';
            }
        }
        const margenInferior = window.matchMedia('(max-width: 800px)').matches ? 80 : 16;
        if (
            enfocar ||
            (panel.getBoundingClientRect().bottom > window.innerHeight - margenInferior &&
                barra.getBoundingClientRect().top > 80)
        ) {
            barra.scrollIntoView({ block: 'start' });
        }
    }

    // Una sola entrada en el historial aunque se cambie de estadística o página.
    function cambiar(tipo, numero = 1) {
        if (!tipo && history.state?.desdeResumen) {
            history.back();
            return;
        }
        const url = new URL(location.href);
        url.hash = '';
        if (tipo) url.searchParams.set('actividad', tipo);
        else url.searchParams.delete('actividad');
        if (numero > 1) url.searchParams.set('hoja', numero);
        else url.searchParams.delete('hoja');
        if (tipo && !activo) history.pushState({ desdeResumen: true }, '', url);
        else history.replaceState(history.state, '', url);
        mostrar(tipo && activo?.dataset.estadistica === tipo);
    }

    barra.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-estadistica]');
        if (boton) cambiar(boton === activo ? null : boton.dataset.estadistica);
    });
    panel.addEventListener('click', (e) => {
        const boton = e.target.closest('button');
        if (!boton) return;
        if (boton.hasAttribute('data-cerrar-actividad')) cambiar(null);
        if (boton.hasAttribute('data-reintentar')) mostrar(true);
        if (boton.dataset.paginaActividad)
            cambiar(activo.dataset.estadistica, Number(boton.dataset.paginaActividad));
        const foto = fotos[boton.dataset.fotoPerfil];
        if (foto) {
            modal(`<img class="mt-2 block max-h-[55dvh] w-full rounded-xl object-contain" src="${imagenSegura(foto.imagen)}" alt="${seguro(foto.descripcion || foto.titulo)}">
                <p class="break-words text-sm">${seguro(foto.descripcion)}</p>
                <a class="iv-btn-light" href="${ruta('evento', foto.id_evento)}">${seguro(foto.titulo)} ${icono('flecha', 'size-4')}</a>`);
            dialogo.querySelector('a').addEventListener('click', () => dialogo.close());
        }
    });
    window.addEventListener('popstate', () => mostrar(), { signal });
    document.addEventListener(
        'keydown',
        (e) => {
            if (
                activo &&
                e.key === 'Escape' &&
                !dialogo.open &&
                (panel.contains(e.target) || barra.contains(e.target))
            )
                cambiar(null);
        },
        { signal }
    );
    mostrar();
}
