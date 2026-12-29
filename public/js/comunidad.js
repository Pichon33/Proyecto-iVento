'use strict';

const seccionesComunidad = {
    inicio: ['brujula', 'Inicio'],
    siguiendo: ['corazon', 'Siguiendo'],
    personas: ['buscar', 'Descubrir personas'],
    grupos: ['comunidad', 'Mis grupos'],
    ranking: ['trofeo', 'Ranking'],
    seguidores: ['persona', 'Seguidores'],
};
const textoSocial = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
const interesesSocial = (s) => [
    ...new Set(
        String(s || '')
            .split(',')
            .map((i) => i.trim())
            .filter(Boolean)
    ),
];
const activoSocial = (e) => !e.pasado && !Number(e.cancelado);
const coincideCiudad = (c, ciudad) =>
    Boolean(ciudad) && textoSocial(c).replace(/ \(aprox\.\)$/, '') === textoSocial(ciudad);
const esAfin = (p, intereses) =>
    interesesSocial(p.intereses).filter((i) => intereses.includes(textoSocial(i)));

function planesComunidad(eventos, seguidos, intereses, ciudad, hoy) {
    const planes = eventos.filter(activoSocial);
    const usados = new Set();
    function elegir(filas, max = 3) {
        const seleccion = filas.filter((e) => !usados.has(e.id_evento)).slice(0, max);
        seleccion.forEach((e) => usados.add(e.id_evento));
        return seleccion;
    }
    const siguiendo = elegir(planes.filter((e) => seguidos.has(Number(e.id_usuario))));
    const popularidad = (a, b) => Number(b.asistentes) - Number(a.asistentes);
    const populares = elegir(
        planes.filter((e) => Number(e.asistentes) > 0 && fechaEnFiltro(e, 'semana', hoy)).sort(popularidad),
        Math.min(3, Math.floor((planes.length - siguiendo.length) / 2))
    );
    const relevancia = (e) =>
        Number(coincideCiudad(e.ciudad || e.ciudad_tarjeta, ciudad)) +
        2 * intereses.filter((i) => textoSocial(e.titulo + ' ' + e.categoria).includes(i)).length;
    const paraVos = elegir(
        planes.sort((a, b) => relevancia(b) - relevancia(a) || popularidad(a, b)),
        6
    );
    return { siguiendo, paraVos, populares };
}

function filtrarPersonas(personas, consulta, filtro, ciudad, intereses) {
    const q = textoSocial(consulta);
    return personas.filter((p) => {
        if (filtro === 'ciudad' && !coincideCiudad(p.ciudad, ciudad)) return false;
        if (filtro === 'organizadores' && !p.organizador) return false;
        if (filtro === 'intereses' && !esAfin(p, intereses).length) return false;
        return !q || textoSocial([p.username, p.ciudad, p.intereses].join(' ')).includes(q);
    });
}

async function comunidad() {
    const el = (id) => document.getElementById(id);
    const uid = Number(sesion.usuario.id);
    const ficha = (id) => (Number(id) === uid ? ruta('perfil') : ruta('usuario', id));
    const esDuenio = (g) => Number(g.id_usuario) === uid;
    const buscarGrupo = (id) => datos.grupos.find((g) => Number(g.id) === Number(id));
    const planesGrupo = (g) => eventos.filter((e) => Object.hasOwn(g.eventos, e.id_evento));
    const estilo = (g) => insigniaLista({ icono: g.icono || 'comunidad', color: g.color });
    const numero = (n, uno, muchos) => `${n} ${n === 1 ? uno : muchos}`;
    const personasDe = (v) =>
        datos.personas.filter((p) =>
            v === 'siguiendo' ? p.siguiendo : v === 'seguidores' ? p.meSigue : true
        );
    const url = (v, id, tab) =>
        ruta('comunidad', id) +
        (v === 'inicio' ? '' : '&vista=' + v) +
        (tab && tab !== 'eventos' ? '&tab=' + tab : '');
    const enlace = (v, html, clase, id = '', tab = '') =>
        `<a class="${clase}" href="${url(v, id, tab)}" data-social="ir" ${v === vista && !grupo ? 'aria-current="page"' : ''}>${html}</a>`;
    const boton = (accion, s, t, id = '', clase = 'iv-btn-light') =>
        `<button type="button" class="${clase}" data-social="${accion}" data-id="${id}">${icono(s, 'size-4 shrink-0')} ${seguro(t)}</button>`;
    const accion = (a, s, t, id) =>
        `<button type="button" class="iv-saved-action" data-social="${a}" data-id="${id}" title="${seguro(t)}" aria-label="${seguro(t)}">${icono(s)}</button>`;
    const abrir = (titulo, html) =>
        modal(
            `<section class="iv-saved-dialog"><h2 class="iv-section-title mr-10 break-words">${seguro(titulo)}</h2>${html}<p id="social-estado" class="m-0 mt-2 text-sm" role="status"></p></section>`
        );
    const nuevo = () => boton('nuevo', 'mas', 'Crear grupo', '', 'iv-btn');
    const unirse = () => boton('unir', 'entrada', 'Unirme con código');
    const buscador = (id, titulo, valor = '') =>
        `<label class="relative block">${icono('buscar', 'size-5 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-violet-600 dark:text-iv-accent')}<input type="search" class="iv-input pl-11" id="${id}" value="${seguro(valor)}" placeholder="${titulo}" aria-label="${titulo}"></label>`;
    const vacioSocial = (titulo, texto, v, label) =>
        `<div class="iv-empty iv-empty-bruno"><img src="public/img/bruno.webp" alt="" width="100" height="100"><div><p class="iv-empty-title">${titulo}</p><p>${texto}</p>${v ? enlace(v, label, 'iv-btn-light mt-3') : ''}</div></div>`;
    let datos,
        personas,
        intereses,
        vista,
        grupo,
        tab,
        ocupado = false;
    let q = '',
        filtro = 'todos',
        limite = 18;

    async function cargar() {
        datos = await api('comunidad', '', undefined, { resumen: 1 });
        eventos = datos.eventos.filter((e) => e.visibilidad === 'publico' && e.estado === 'Aprobado');
        personas = new Map([datos.yo, ...datos.personas].map((p) => [Number(p.id_usuario), p]));
        intereses = interesesSocial(datos.intereses).map(textoSocial);
    }

    function guardarPosicion() {
        history.replaceState(
            {
                ...history.state,
                comunidad: {
                    q,
                    filtro,
                    limite,
                    y: window.scrollY,
                    uid,
                    barra: el('iv-comunidad-pestanas')?.scrollLeft,
                    aside: el('iv-comunidad-lateral')?.scrollTop,
                },
            },
            ''
        );
    }
    function navegar(destino, reemplazar = false) {
        if (dialogo.open) dialogo.close();
        if (new URL(destino, location.href).href === location.href) {
            restaurar();
            return;
        }
        if (!reemplazar) guardarPosicion();
        history[reemplazar ? 'replaceState' : 'pushState']({}, '', destino);
        restaurar();
    }
    function restaurar() {
        const p = new URLSearchParams(location.search);
        grupo = buscarGrupo(p.get('id'));
        const v = p.get('vista') || (location.hash === '#grupos' ? 'grupos' : 'inicio');
        vista = grupo || p.has('id') ? 'grupos' : Object.hasOwn(seccionesComunidad, v) ? v : 'inicio';
        tab = ['integrantes', 'info'].includes(p.get('tab')) ? p.get('tab') : 'eventos';
        const estado = history.state?.comunidad;
        const anterior = estado?.uid === uid ? estado : {};
        q = anterior.q || '';
        filtro = anterior.filtro || 'todos';
        limite = anterior.limite || 18;
        pintar();
        const barra = el('iv-comunidad-pestanas');
        const activo = barra.querySelector('[aria-current]');
        barra.scrollLeft = anterior.barra ?? (activo ? activo.offsetLeft - barra.offsetLeft - 20 : 0);
        el('iv-comunidad-lateral').scrollTop = anterior.aside || 0;
        window.scrollTo(0, anterior.y || 0);
        if (!grupo && p.has('id')) aviso('Este grupo ya no está disponible.');
    }

    function pintar() {
        const totales = {
            siguiendo: personasDe('siguiendo').length,
            seguidores: personasDe('seguidores').length,
            grupos: datos.grupos.length,
        };
        const nav = (v, movil) => {
            const [s, t] = seccionesComunidad[v];
            const actual = v === vista || (vista === 'seguidores' && v === 'personas');
            const titulo = movil ? { personas: 'Descubrir', grupos: 'Grupos' }[v] || t : t;
            return `<a href="${url(v)}" data-social="ir" class="${movil ? 'iv-chip' : 'iv-saved-link'}" ${actual ? 'aria-current="page"' : ''}>${icono(s, movil ? 'size-4' : 'size-5')}${titulo}</a>`;
        };
        const secciones = ['inicio', 'siguiendo', 'personas', 'grupos', 'ranking'];
        contenido.innerHTML = `<header class="mb-4 flex items-center justify-between gap-2">
            <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Comunidad</h1>
            <a href="${ruta('eventos')}" class="iv-btn-light px-3">${icono('calendario', 'size-4')}<span class="hidden sm:inline">Explorar eventos</span><span class="sm:hidden">Eventos</span></a></header>
            <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
            <aside id="iv-comunidad-lateral" class="iv-panel sticky top-4 flex max-h-[calc(100dvh-2rem)] w-1/4 min-w-[250px] shrink-0 flex-col gap-3 overflow-y-auto p-3 max-lg:hidden">
                <nav aria-label="Comunidad">${secciones.map((v) => nav(v, false)).join('')}</nav>
                ${vista === 'grupos' ? '' : nuevo() + unirse()}
                ${
                    datos.grupos.length && (grupo || vista !== 'grupos')
                        ? `<div class="grid min-w-0 gap-1 border-t border-slate-200 pt-3 dark:border-iv-line">
                    <h2 class="m-0 px-2 py-1 text-sm">Tus grupos</h2>
                    ${datos.grupos.map((g) => enlace('grupos', `${estilo(g)}<span class="truncate">${seguro(g.nombre)}</span>`, `iv-saved-link min-w-0 p-1 ${g.id === grupo?.id ? 'iv-social-active' : ''}`, g.id)).join('')}</div>`
                        : ''
                }
            </aside>
            <section class="min-w-0 lg:flex-1">
                <div class="iv-saved-stats">${Object.entries(totales)
                    .map(([v, n]) =>
                        enlace(
                            v,
                            `${icono(seccionesComunidad[v][0])}<span>${seccionesComunidad[v][1]}</span><strong>${n}</strong>`,
                            'iv-saved-stat'
                        )
                    )
                    .join('')}</div>
                <nav id="iv-comunidad-pestanas" class="iv-saved-filters mb-3 lg:hidden" aria-label="Comunidad">${secciones.map((v) => nav(v, true)).join('')}</nav>
                <div id="social-vista"></div>
            </section></div>`;
        const zona = el('social-vista');
        if (grupo) zona.innerHTML = detalleGrupo(grupo);
        else if (vista === 'inicio') zona.innerHTML = inicio();
        else if (vista === 'grupos') zona.innerHTML = misGrupos();
        else if (vista === 'ranking') zona.innerHTML = ranking();
        else {
            zona.innerHTML = `<h2 class="iv-section-title">${seccionesComunidad[vista][1]}</h2>
                ${buscador('social-buscar', 'Nombre, ciudad o interés', q)}
                <div class="iv-saved-filters" id="social-filtros">${Object.entries({
                    todos: 'Todos',
                    ciudad: 'Mi ciudad',
                    intereses: 'Intereses similares',
                    organizadores: 'Organizadores',
                })
                    .filter(
                        ([k]) =>
                            !(
                                (k === 'ciudad' && !sesion.ciudadPerfil) ||
                                (k === 'intereses' && !intereses.length)
                            )
                    )
                    .map(
                        ([k, t]) =>
                            `<button class="iv-chip" data-social="filtrar" data-filtro="${k}">${t}</button>`
                    )
                    .join('')}</div>
                <div id="social-resultados" class="mt-2"></div>`;
            mostrarPersonas();
        }
    }

    function tarjetaPersona(p) {
        const id = p.id_usuario;
        const comunes = esAfin(p, intereses);
        const detalle = [
            p.organizador ? 'Organiza eventos' : '',
            p.ciudad,
            p.nivel ? 'Nivel ' + p.nivel : '',
        ].filter(Boolean);
        return `<article class="iv-panel flex flex-col gap-3 p-4">
            <a href="${ficha(id)}" class="iv-social-profile">${avatar(p.username, p.avatar)}
                <span class="min-w-0"><strong class="block truncate">${seguro(p.username)}</strong>
                <small class="iv-muted block">${seguro(detalle.join(' · '))}</small></span></a>
            ${comunes.length ? `<span class="iv-muted break-words">En común · ${seguro(comunes.join(', '))}</span>` : ''}
            ${p.insignias?.length ? `<div class="flex flex-wrap gap-1">${p.insignias.map((t) => `<span class="iv-social-badge">${icono('trofeo', 'size-3')} ${seguro(t)}</span>`).join('')}</div>` : ''}
            <div class="mt-auto flex flex-wrap items-center justify-between gap-2">
                <a class="iv-social-text" href="${ficha(id)}">Ver perfil ${icono('flecha', 'size-4')}</a>
                ${p.permiteSeguir || p.siguiendo ? boton('seguir', p.siguiendo ? 'check' : 'mas', p.siguiendo ? 'Siguiendo' : 'Seguir', id, p.siguiendo ? 'iv-btn-light' : 'iv-btn') : ''}
            </div></article>`;
    }
    const cuadriculaPersonas = (filas) =>
        `<div class="grid gap-3 sm:grid-cols-2">${filas.map(tarjetaPersona).join('')}</div>`;
    function mostrarPersonas() {
        const filas = filtrarPersonas(personasDe(vista), q, filtro, sesion.ciudadPerfil, intereses);
        for (const b of el('social-filtros').children)
            b.setAttribute('aria-pressed', String(b.dataset.filtro === filtro));
        el('social-resultados').innerHTML = filas.length
            ? `<p class="iv-muted my-2" role="status">${numero(filas.length, 'perfil', 'perfiles')}</p>` +
              cuadriculaPersonas(filas.slice(0, limite)) +
              (filas.length > limite
                  ? boton('mas-personas', 'mas', 'Ver más perfiles', '', 'iv-btn-light mt-4 w-full')
                  : '')
            : q || filtro !== 'todos'
              ? vacioSocial('Sin coincidencias', 'Probá con otro nombre o interés.') +
                boton('limpiar', 'volver', 'Limpiar filtros', '', 'iv-btn-light mt-3')
              : vacioSocial(
                    vista === 'seguidores'
                        ? 'Todavía no tenés seguidores'
                        : vista === 'siguiendo'
                          ? 'Todavía no seguís a nadie'
                          : 'Todavía no hay otros perfiles',
                    'Cuando haya novedades las vas a encontrar acá.',
                    vista !== 'personas' ? 'personas' : '',
                    'Descubrir personas'
                );
    }

    function tarjetaSocial(e, g) {
        const id = e.id_evento;
        const cabecera = `<div class="iv-social-author"><a class="iv-social-profile" href="${ficha(e.id_usuario)}">
            ${avatar(e.organizador, e.avatar, 'size-8')}<span class="truncate">${seguro(e.organizador)}</span></a></div>`;
        const va = e.participacion === 'voy',
            espera = e.participacion === 'espera';
        const cuantos = g?.eventos[id];
        const acciones = `${g ? `<span class="iv-social-going">${icono('comunidad', 'size-4')} ${cuantos ? numero(cuantos, 'integrante va', 'integrantes van') : 'Nadie del grupo se anotó aún'}</span>` : ''}
        <div class="iv-social-actions">
            ${g && activoSocial(e) ? boton('participar', va ? 'check' : espera ? 'reloj' : 'mas', va ? 'Voy' : espera ? 'En espera' : 'Me sumo', id, 'iv-chip mr-auto') : ''}
            ${!g ? boton('compartir', 'comunidad', 'Compartir con grupo', id, 'iv-social-text mr-auto') : accion('compartir', 'compartir', 'Compartir con otro grupo', id)}
            ${Number.isFinite(e.lat) && Number.isFinite(e.lng) ? `<a class="iv-saved-action" aria-label="Ver en el mapa" title="Ver en el mapa" href="${ruta('mapa', id)}">${icono('mapa')}</a>` : ''}
            ${g && esDuenio(g) ? accion('quitar', 'cerrar', 'Quitar del grupo', id) : ''}
        </div>`;
        return tarjetaCatalogo(e, { cabecera, acciones });
    }
    const cuadricula = (filas, g) =>
        `<div class="grid gap-4 sm:grid-cols-2 ${filas.length >= 3 ? 'min-[1200px]:grid-cols-3' : ''}">${filas.map((e) => tarjetaSocial(e, g)).join('')}</div>`;
    function inicio() {
        const seguidos = new Set(personasDe('siguiendo').map((p) => Number(p.id_usuario)));
        const { siguiendo, paraVos, populares } = planesComunidad(
            eventos,
            seguidos,
            intereses,
            sesion.ciudadPerfil,
            sesion.hoy
        );
        const sugerencias = datos.personas.filter((p) => !p.siguiendo && p.permiteSeguir);
        const afinidad = (p) =>
            esAfin(p, intereses).length +
            Number(coincideCiudad(p.ciudad, sesion.ciudadPerfil)) +
            Number(p.organizador);
        sugerencias.sort((a, b) => afinidad(b) - afinidad(a));
        const fila = (
            s,
            t,
            html,
            mas = ''
        ) => `<section class="mb-6"><div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 class="iv-social-title">${icono(s)} ${t}</h2>${mas}</div>${html}</section>`;
        const anteriores = eventos
            .filter((e) => e.pasado && !Number(e.cancelado))
            .reverse()
            .slice(0, 6);
        return (
            (siguiendo.length ? fila('corazon', 'De quienes seguís', cuadricula(siguiendo)) : '') +
            (paraVos.length ? fila('brujula', 'Para vos', cuadricula(paraVos)) : '') +
            (populares.length ? fila('estrella', 'Populares esta semana', cuadricula(populares)) : '') +
            (!eventos.some(activoSocial)
                ? vacioSocial(
                      'Todavía no hay planes próximos',
                      'Podés conocer a quienes organizan eventos o armar tu grupo.',
                      'grupos',
                      'Ver mis grupos'
                  )
                : '') +
            (sugerencias.length
                ? fila(
                      'persona',
                      'Personas para conocer',
                      cuadriculaPersonas(sugerencias.slice(0, 2)),
                      enlace('personas', 'Ver perfiles ' + icono('flecha', 'size-4'), 'iv-social-text')
                  )
                : '') +
            (datos.grupos.length
                ? fila(
                      'comunidad',
                      'Mis grupos',
                      rejillaGrupos(datos.grupos.slice(0, 2)),
                      enlace('grupos', 'Ver grupos ' + icono('flecha', 'size-4'), 'iv-social-text')
                  )
                : '') +
            (anteriores.length
                ? `<details class="iv-saved-group"><summary>${icono('reloj')} Eventos recientes ${icono('flecha', 'ml-auto size-4')}</summary><div class="mt-3">${cuadricula(anteriores)}</div></details>`
                : '')
        );
    }

    function ranking() {
        const top = datos.ranking.filter((p) => p.puesto <= 3);
        const propio = datos.ranking.find((p) => Number(p.id_usuario) === uid);
        const puntos = (p) => (p.puntos == null ? 'Puntos ocultos' : numero(p.puntos, 'punto', 'puntos'));
        return `<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 class="iv-social-title">${icono('trofeo')} Ranking comunitario</h2>
            ${boton('puntos', 'estrella', 'Cómo sumar puntos', '', 'iv-chip')}</div>
            <div class="iv-social-podium">${top
                .map(
                    (
                        p
                    ) => `<a href="${ficha(p.id_usuario)}" data-puesto="${p.puesto}" class="${Number(p.id_usuario) === uid ? 'iv-social-active' : ''}">
                ${icono('trofeo', 'size-6')}${avatar(p.username, p.avatar, 'size-11')}
                <strong class="w-full truncate">${p.puesto}. ${seguro(p.username)}</strong><small>${puntos(p)}</small></a>`
                )
                .join('')}</div>
            ${
                propio
                    ? `<div class="iv-panel iv-social-active my-4 flex items-center justify-between gap-2 p-4 text-sm">
                <strong>Tu puesto · ${propio.puesto}º</strong>${puntos(propio)}</div>`
                    : `<p class="iv-muted">Tu perfil está oculto en el ranking. Podés cambiarlo desde <a class="iv-social-text" href="${ruta('perfil')}">Privacidad</a>.</p>`
            }
            ${datos.ranking
                .filter((p) => p.puesto > 3 && p.puesto <= 10)
                .map(
                    (
                        p
                    ) => `<a class="iv-social-row iv-panel ${Number(p.id_usuario) === uid ? 'iv-social-active' : ''}" href="${ficha(p.id_usuario)}">
                <strong>${p.puesto}º</strong>${avatar(p.username, p.avatar, 'size-9')}<span class="mr-auto truncate">${seguro(p.username)}</span>
                <span class="shrink-0 text-xs">${puntos(p)}</span></a>`
                )
                .join('')}`;
    }
    function rejillaGrupos(filas) {
        return `<div class="grid gap-3 sm:grid-cols-2">${filas
            .map((g) => {
                const n = planesGrupo(g).filter(activoSocial).length;
                return `<article class="iv-panel relative p-4">
                ${enlace(
                    'grupos',
                    `<div class="flex items-center gap-3 pr-9">${estilo(g)}<strong class="truncate">${seguro(g.nombre)}</strong></div>
                    <p class="iv-muted line-clamp-2 break-words">${seguro(g.descripcion || 'Grupo por invitación')}</p>
                    <div class="mb-3 flex items-center gap-3 text-xs"><div class="flex -space-x-2">${g.integrantes
                        .slice(0, 4)
                        .map((id) => {
                            const p = personas.get(id);
                            return avatar(
                                p.username,
                                p.avatar,
                                'size-8 ring-2 ring-white dark:ring-iv-surface'
                            );
                        })
                        .join('')}</div>${numero(g.miembros, 'integrante', 'integrantes')}</div>
                    <div class="iv-social-text">${icono('calendario', 'size-4')}${numero(n, 'plan próximo', 'planes próximos')}${icono('flecha', 'size-4')}</div>`,
                    'block text-inherit no-underline',
                    g.id
                )}
                <button class="iv-saved-action absolute right-2 top-3" data-social="menu" data-id="${g.id}" aria-label="Opciones de ${seguro(g.nombre)}">•••</button>
            </article>`;
            })
            .join('')}</div>`;
    }
    function misGrupos() {
        return (
            `<div class="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 class="iv-social-title">${icono('comunidad')} Mis grupos</h2>
            <div class="iv-social-buttons">${nuevo()}${unirse()}</div></div>` +
            (datos.grupos.length
                ? rejillaGrupos(datos.grupos)
                : vacioSocial(
                      'Armá tu primera salida',
                      'Creá un grupo para compartir planes o unite con el código que te pasaron.'
                  ))
        );
    }
    function detalleGrupo(g) {
        const planes = planesGrupo(g),
            actuales = planes.filter(activoSocial),
            otros = planes.filter((e) => !activoSocial(e)).reverse();
        const titulo = `<div class="mb-4 flex items-center gap-2">
            ${enlace('grupos', icono('volver') + '<span class="sr-only">Volver a mis grupos</span>', 'iv-profile-icon')}
            ${estilo(g)}<div class="min-w-0 flex-1"><h2 class="iv-section-title m-0 break-words">${seguro(g.nombre)}</h2><small>${numero(g.miembros, 'integrante', 'integrantes')}</small></div>
            <button class="iv-saved-action" data-social="menu" data-id="${g.id}" aria-label="Opciones del grupo">•••</button></div>
            <nav class="iv-social-tabs" aria-label="Secciones del grupo">${Object.entries({
                eventos: 'Eventos',
                integrantes: 'Integrantes',
                info: 'Información',
            })
                .map(([k, t]) => enlace('grupos', t, k === tab ? 'iv-social-active' : '', g.id, k))
                .join('')}</nav>`;
        if (tab === 'integrantes')
            return (
                titulo +
                boton('invitar', 'compartir', 'Invitar', g.id, 'iv-btn mb-3') +
                g.integrantes
                    .map((id) => {
                        const p = personas.get(id);
                        return `<div class="iv-social-row iv-panel">
                <a class="iv-social-profile flex-1" href="${ficha(id)}">${avatar(p.username, p.avatar, 'size-10')}
                    <span class="min-w-0"><strong class="block truncate">${seguro(p.username)}</strong>${id === Number(g.id_usuario) ? '<small>Administra el grupo</small>' : ''}</span></a>
                ${esDuenio(g) && id !== uid ? accion('gestionar', 'ajustes', 'Administrar a ' + p.username, id) : ''}</div>`;
                    })
                    .join('')
            );
        if (tab === 'info')
            return (
                titulo +
                `<div class="iv-panel iv-social-info"><p class="iv-muted mt-0 whitespace-pre-wrap break-words">${seguro(g.descripcion || 'Grupo por invitación')}</p>
            ${invitar(g)}<div class="mt-3 grid gap-2 sm:grid-cols-2">${opcionesGrupo(g)}</div></div>`
            );
        return (
            titulo +
            `<div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 class="m-0 text-base">Próximos planes</h3>${boton('agregar', 'mas', 'Agregar evento', g.id, 'iv-btn')}</div>` +
            (actuales.length
                ? cuadricula(actuales, g)
                : vacioBruno(
                      'Todavía no hay próximos planes',
                      'Agregá un evento público para organizar la salida.'
                  )) +
            (otros.length
                ? `<details class="iv-saved-group mt-4"><summary>${icono('reloj')} Finalizados y cancelados ${icono('flecha', 'ml-auto size-4')}</summary><div class="mt-3">${cuadricula(otros, g)}</div></details>`
                : '')
        );
    }
    function opcionesGrupo(g) {
        return esDuenio(g)
            ? boton('editar', 'lapiz', 'Editar grupo', g.id) +
                  boton('codigo', 'entrada', 'Regenerar código', g.id) +
                  (g.miembros > 1
                      ? boton('transferir-info', 'persona', 'Transferir administración', g.id)
                      : '') +
                  boton('eliminar', 'cerrar', 'Eliminar grupo', g.id)
            : boton('salir', 'volver', 'Salir del grupo', g.id);
    }
    function invitar(g) {
        return `<label class="iv-label">Código de invitación<input class="iv-input" value="${seguro(g.codigo)}" readonly></label>
            <div class="iv-social-buttons mt-2">${boton('copiar', 'entrada', 'Copiar código', g.id)}${boton('whatsapp', 'compartir', 'WhatsApp', g.id)}</div>`;
    }
    function formulario(g, idEvento) {
        abrir(
            g ? 'Editar grupo' : 'Crear grupo',
            `<form id="social-form" data-id="${g?.id || ''}" data-evento="${idEvento || ''}" class="grid gap-4">
            <label class="iv-label">Nombre del grupo<input name="nombre" class="iv-input" maxlength="100" required placeholder="Amigos del finde" value="${seguro(g?.nombre)}"></label>
            <label class="iv-label">Descripción (opcional)<textarea name="descripcion" class="iv-input" rows="2" maxlength="300" placeholder="¿Qué planes les gustan?">${seguro(g?.descripcion)}</textarea></label>
            <fieldset><legend>Ícono</legend>${radiosEstilo('icono', iconosLista, g?.icono || 'comunidad')}</fieldset>
            <fieldset><legend>Color</legend>${radiosEstilo('color', coloresLista, g?.color || 'violeta')}</fieldset>
            <button class="iv-btn">${g ? 'Guardar cambios' : idEvento ? 'Crear y compartir evento' : 'Crear grupo'}</button></form>`
        );
        el('social-form').elements.nombre.focus();
    }
    function opcionesEventos() {
        const busqueda = textoSocial(el('buscar-plan').value);
        const filas = eventos.filter(
            (e) =>
                activoSocial(e) &&
                !Object.hasOwn(grupo.eventos, e.id_evento) &&
                textoSocial([e.titulo, e.nombre_lugar, e.categoria, e.ciudad].join(' ')).includes(busqueda)
        );
        el('opciones-planes').innerHTML =
            filas
                .map(
                    (
                        e
                    ) => `<button class="iv-btn-light justify-start text-left" data-social="sumar-plan" data-id="${e.id_evento}">
            <img class="size-12 shrink-0 rounded-lg object-cover" loading="lazy" src="${portadaCatalogo(e)}" alt="">
            <span class="min-w-0 break-words">${seguro(e.titulo)}<small class="iv-muted block">${seguro([e.ciudad || e.ciudad_tarjeta, fechaCatalogo(e)].filter(Boolean).join(' · '))}</small></span>
            ${icono('mas', 'size-4 ml-auto shrink-0')}</button>`
                )
                .join('') || '<p class="iv-muted">No hay otros eventos públicos próximos para agregar.</p>';
    }
    function confirmar(a, titulo, detalle, id) {
        abrir(
            titulo,
            `<p class="iv-muted break-words">${seguro(detalle)}</p><div class="iv-social-buttons">
            ${boton('cerrar', 'volver', 'Cancelar')}${boton('confirmar-' + a, 'check', 'Confirmar', id, 'iv-btn')}</div>`
        );
    }

    async function actualizar(mensaje, destino, reemplazar = false) {
        if (dialogo.open) dialogo.close();
        guardarPosicion();
        await cargar();
        if (destino) navegar(destino, reemplazar);
        else restaurar();
        aviso(mensaje);
    }
    async function actuar(b) {
        const a = b.dataset.social,
            id = Number(b.dataset.id);
        const g = buscarGrupo(id),
            p = personas.get(id),
            e = eventos.find((e) => e.id_evento === id);
        switch (a) {
            case 'ir':
                navegar(b.href);
                break;
            case 'cerrar':
                dialogo.close();
                break;
            case 'limpiar':
                q = '';
                el('social-buscar').value = '';
                filtro = 'todos';
                limite = 18;
                mostrarPersonas();
                break;
            case 'filtrar':
                filtro = b.dataset.filtro;
                limite = 18;
                mostrarPersonas();
                break;
            case 'mas-personas':
                limite += 18;
                mostrarPersonas();
                break;
            case 'seguir':
                await api('seguir', id, { activo: !p.siguiendo });
                p.siguiendo = !p.siguiendo;
                guardarPosicion();
                restaurar();
                aviso(
                    p.siguiendo
                        ? 'Ahora seguís a ' + p.username + '.'
                        : 'Dejaste de seguir a ' + p.username + '.'
                );
                break;
            case 'puntos':
                abrir(
                    'Cómo sumar puntos',
                    `<p class="iv-muted">Cada 100 puntos subís de nivel.</p>${[
                        ['calendario', 'Publicar un evento aprobado', 30],
                        ['pin', 'Confirmar asistencia', 20],
                        ['foto', 'Compartir una foto visible', 5],
                    ]
                        .map(
                            ([s, t, n]) =>
                                `<div class="iv-social-row">${icono(s)} ${t}<strong class="ml-auto">+${n}</strong></div>`
                        )
                        .join('')}`
                );
                break;
            case 'nuevo':
                formulario(null, id);
                break;
            case 'editar':
                formulario(g);
                break;
            case 'unir':
                abrir(
                    'Unirme con código',
                    `<form id="social-form" class="grid gap-3">
                    <label class="iv-label">Código de invitación<input name="codigo" class="iv-input" maxlength="20" required autocomplete="off" autocapitalize="none" spellcheck="false"></label>
                    <button class="iv-btn">Unirme al grupo</button></form>`
                );
                el('social-form').elements.codigo.focus();
                break;
            case 'menu':
                abrir(
                    g.nombre,
                    `<div class="grid gap-2">${boton('invitar', 'compartir', 'Invitar', id)}
                    ${enlace('grupos', icono('comunidad') + ' Integrantes', 'iv-btn-light', id, 'integrantes')}${opcionesGrupo(g)}</div>`
                );
                break;
            case 'invitar':
                abrir('Invitar al grupo', invitar(g));
                break;
            case 'copiar':
                try {
                    await navigator.clipboard.writeText(g.codigo);
                    if (dialogo.open) el('social-estado').textContent = 'Código copiado.';
                    else aviso('Código copiado.');
                } catch {
                    b.closest('.iv-social-buttons').previousElementSibling.querySelector('input').select();
                    if (dialogo.open) el('social-estado').textContent = 'Copiá el código seleccionado.';
                    else aviso('Copiá el código seleccionado.');
                }
                break;
            case 'whatsapp': {
                const mensaje = `Sumate a «${g.nombre}» en iVento. En Comunidad, elegí Mis grupos → Unirme con código e ingresá ${g.codigo}. ${new URL(url('grupos'), location.href).href}`;
                window.open(
                    'https://wa.me/?text=' + encodeURIComponent(mensaje),
                    '_blank',
                    'noopener,noreferrer'
                );
                break;
            }
            case 'gestionar':
                abrir(
                    p.username,
                    `<div class="grid gap-2">${boton('transferir', 'escudo', 'Transferir administración', id)}${boton('expulsar', 'cerrar', 'Quitar integrante', id)}</div>`
                );
                break;
            case 'transferir-info':
                navegar(url('grupos', id, 'integrantes'));
                aviso('Usá el botón de ajustes junto al nombre del nuevo administrador.');
                break;
            case 'expulsar':
                confirmar(
                    a,
                    '¿Quitar integrante?',
                    `Se quitará a ${p.username} y se renovará el código de invitación.`,
                    id
                );
                break;
            case 'transferir':
                confirmar(
                    a,
                    '¿Transferir administración?',
                    `${p.username} pasará a administrar el grupo y se renovará el código. Vas a seguir como integrante.`,
                    id
                );
                break;
            case 'codigo':
                confirmar(
                    a,
                    '¿Renovar el código?',
                    `El código anterior de «${g.nombre}» dejará de funcionar.`,
                    id
                );
                break;
            case 'salir':
                confirmar(a, '¿Salir del grupo?', `Dejarás de ver los planes de «${g.nombre}».`, id);
                break;
            case 'eliminar':
                confirmar(
                    a,
                    '¿Eliminar el grupo?',
                    `Se eliminará «${g.nombre}» para todos sus integrantes. Los eventos se conservan. Esta acción es irreversible.`,
                    id
                );
                break;
            case 'quitar':
                confirmar(
                    a,
                    '¿Quitar este plan?',
                    `Se quitará «${e.titulo}» de este grupo. Se mantendrán las inscripciones.`,
                    id
                );
                break;
            case 'confirmar-transferir':
            case 'confirmar-expulsar':
            case 'confirmar-quitar':
                await api(
                    a === 'confirmar-quitar' ? 'grupo-quitar-evento' : 'grupo-' + a.slice(10),
                    grupo.id,
                    a === 'confirmar-quitar' ? { evento: id } : { usuario: id }
                );
                await actualizar(
                    a === 'confirmar-quitar'
                        ? 'Plan quitado del grupo.'
                        : 'Grupo actualizado. Se renovó el código.'
                );
                break;
            case 'confirmar-codigo':
                await api('grupo-codigo', id, {});
                await actualizar('Código renovado.');
                abrir('Nuevo código', invitar(buscarGrupo(id)));
                break;
            case 'confirmar-salir':
            case 'confirmar-eliminar':
                await api('grupo-' + a.slice(10), id, {});
                await actualizar(
                    a === 'confirmar-salir' ? 'Saliste del grupo.' : 'Grupo eliminado.',
                    Number(grupo?.id) === id ? url('grupos') : null,
                    true
                );
                break;
            case 'compartir':
                abrir(
                    'Compartir con grupo',
                    `<p class="iv-muted break-words">${seguro(e.titulo)}</p><div class="grid gap-2">
                    ${datos.grupos
                        .map(
                            (
                                x
                            ) => `<button class="iv-btn-light justify-start disabled:opacity-60" data-social="destino" data-id="${x.id}" data-evento="${id}" ${Object.hasOwn(x.eventos, id) ? 'disabled' : ''}>
                        ${estilo(x)}<span class="truncate">${seguro(x.nombre)}</span>${Object.hasOwn(x.eventos, id) ? icono('check', 'ml-auto size-5 shrink-0') : ''}</button>`
                        )
                        .join('')}
                    ${boton('nuevo', 'mas', 'Crear grupo', id, 'iv-btn')}</div>`
                );
                break;
            case 'agregar':
                abrir(
                    'Agregar evento',
                    buscador('buscar-plan', 'Buscar evento o ciudad') +
                        '<div class="mt-3 grid gap-2" id="opciones-planes"></div>'
                );
                opcionesEventos();
                break;
            case 'sumar-plan':
            case 'destino':
                await api('grupo-evento', a === 'destino' ? b.dataset.evento : id, {
                    grupo: a === 'destino' ? id : grupo.id,
                });
                await actualizar('Plan compartido con el grupo.');
                break;
            case 'participar':
                if (['voy', 'espera'].includes(e.participacion)) {
                    confirmar(
                        'baja',
                        '¿Cancelar tu participación?',
                        `Vas a dejar tu lugar en «${e.titulo}» para todos los grupos.`,
                        id
                    );
                    return;
                }
                const r = await api('participar', id, { estado: 'voy' });
                await actualizar(
                    r.estado === 'espera' ? 'Estás en la lista de espera.' : '¡Te sumaste al evento!'
                );
                break;
            case 'confirmar-baja':
                await api('participar', id, { estado: 'no-voy' });
                await actualizar('Participación cancelada.');
                break;
        }
    }

    async function ejecutar(tarea) {
        if (ocupado) return;
        ocupado = true;
        try {
            await tarea();
        } catch (error) {
            if (dialogo.open && el('social-estado')) el('social-estado').textContent = error.message;
            else aviso(error.message);
        } finally {
            ocupado = false;
        }
    }

    await cargar();
    restaurar();
    document.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-social]');
        if (!b) {
            if (ev.target.closest('a[href]')) guardarPosicion();
            return;
        }
        if (b.disabled || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        ejecutar(() => actuar(b));
    });
    document.addEventListener('input', (ev) => {
        if (ev.target.id === 'social-buscar') {
            q = ev.target.value;
            limite = 18;
            mostrarPersonas();
        }
        if (ev.target.id === 'buscar-plan') opcionesEventos();
    });
    dialogo.addEventListener('submit', (ev) => {
        const form = ev.target;
        if (form.id !== 'social-form') return;
        ev.preventDefault();
        const campos = Object.fromEntries(new FormData(form));
        const { id, evento } = form.dataset;
        ejecutar(async () => {
            const accion = id ? 'grupo-editar' : 'codigo' in campos ? 'grupo-unir' : 'grupo';
            if (evento) campos.evento = evento;
            const r = await api(accion, id || '', campos);
            await actualizar(
                id
                    ? 'Grupo actualizado.'
                    : accion === 'grupo'
                      ? 'Grupo creado.'
                      : 'Ya sos parte del grupo.',
                id ? null : url('grupos', r.id)
            );
        });
    });
    history.scrollRestoration = 'manual';
    window.addEventListener('pagehide', guardarPosicion);
    window.addEventListener('popstate', () => {
        if (dialogo.open) dialogo.close();
        restaurar();
    });
    window.addEventListener('pageshow', (ev) => {
        if (ev.persisted)
            ejecutar(async () => {
                await cargar();
                restaurar();
            });
    });
}
