'use strict';

const filtrosIniciales = {
    texto: '',
    categoria: '',
    fecha: 'todas',
    precio: 'todos',
    orden: 'sugerido',
    radio: 'todos',
    grupo: 'todos',
    periodo: 'auto',
    ciudad: '',
};

function portadaCatalogo(e) {
    const imagen = imagenSegura(e.imagen);
    if (imagen) return imagen;
    const categoria = e.categoria || '';
    const fondo = /naturaleza|bienestar/i.test(categoria)
        ? 'naturaleza'
        : { musica: 'musica', tienda: 'feria', juego: 'tecnologia', deporte: 'deportes' }[
              categoriaVisual(categoria).icono
          ] || 'cultura';
    return 'public/img/demo/' + fondo + '.jpg';
}

function fechaCatalogo(e) {
    const dia = new Date(e.fecha + 'T12:00:00');
    const fecha = dia.toLocaleDateString('es-UY', { day: 'numeric', month: 'short', year: 'numeric' });
    const fin = e.fecha_fin && e.fecha_fin !== e.fecha ? ' – ' + fechaBonita(e.fecha_fin) : '';
    return fecha + fin + ' · ' + e.hora.slice(0, 5);
}

function fechaEnFiltro(e, cuando, hoy) {
    if (cuando === 'todas') return true;
    if (cuando === 'pasados') return e.pasado;
    if (Number(e.cancelado) || e.pasado) return false;
    if (cuando === 'proximos') return true;
    const dia = new Date(hoy + 'T12:00:00Z');
    const semana = dia.getUTCDay() || 7;
    const desde = cuando === 'manana' ? 1 : cuando === 'finde' ? Math.max(0, 5 - semana) : 0;
    const hasta = cuando === 'semana' ? 6 : cuando === 'finde' ? 7 - semana : desde;
    const fecha = (n) => new Date(dia.getTime() + n * 86400000).toISOString().slice(0, 10);
    return e.fecha <= fecha(hasta) && (e.fecha_fin || e.fecha) >= fecha(desde);
}

function botonGuardarCatalogo(e, guardados = false) {
    const favoritos = Boolean(e.favorito);
    return `<button type="button" class="iv-heart" ${guardados ? 'data-g' : 'data-accion'}="favorito" data-id="${e.id_evento}" aria-pressed="${favoritos}"
        aria-label="${favoritos ? 'Quitar de guardados' : 'Guardar'} ${seguro(e.titulo)}">${icono('corazon')}</button>`;
}

function tarjetaCatalogo(e, opciones = {}) {
    const lugar = [e.ciudad || e.ciudad_tarjeta, e.nombre_lugar].filter(Boolean);
    const estado = Number(e.cancelado)
        ? 'Cancelado'
        : e.estado !== 'Aprobado'
          ? 'Pendiente'
          : e.pasado
            ? 'Finalizado'
            : e.fecha === sesion.hoy
              ? 'Hoy'
              : e.fecha < sesion.hoy
                ? 'En curso'
                : '';
    return `<article class="iv-event-card iv-discovery-card">
        ${opciones.cabecera || ''}
        ${opciones.sinCorazon ? '' : botonGuardarCatalogo(e, opciones.guardados)}
        <a href="${ruta('evento', e.id_evento)}">
            <div class="relative overflow-hidden">
                <img class="iv-discovery-photo" loading="lazy" src="${portadaCatalogo(e)}" alt="">
                ${estado ? `<span class="iv-discovery-status">${estado}</span>` : ''}
            </div>
            <div class="min-w-0 p-4">
                <div class="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span class="flex min-w-0 items-center gap-1.5 text-violet-700 dark:text-iv-accent">${icono(categoriaVisual(e.categoria).icono, 'size-4 shrink-0')}<span class="truncate">${seguro(e.categoria)}</span></span>
                    <span class="shrink-0 text-teal-700 dark:text-teal-300">${precio(e)}</span>
                </div>
                <h3 class="mb-3 mt-2 line-clamp-2 break-words text-lg font-bold leading-snug">${seguro(e.titulo)}</h3>
                <p>${icono('calendario', 'size-4')}${seguro(fechaCatalogo(e))}</p>
                ${lugar.length ? `<p>${icono('pin', 'size-4')}<span class="min-w-0 truncate">${seguro(lugar.join(' · '))}</span></p>` : ''}
            </div>
            <div class="iv-discovery-foot">
                <span>${Number(e.asistentes) ? icono('comunidad', 'size-4') + ' ' + e.asistentes + (e.pasado ? ' anotados' : ' van') : ''}
                ${Number(e.valoracion) ? icono('estrella', 'size-4') + ' ' + Number(e.valoracion).toFixed(1) : ''}</span>
                <strong>Ver evento ${icono('flecha', 'size-4')}</strong>
            </div>
        </a>
        ${opciones.acciones || ''}
    </article>`;
}

function destacadosCatalogo(filas, inicio = false) {
    if (!filas.length) return '';
    const anterior = filas[0].pasado;
    const etiqueta = anterior
        ? 'Destacados anteriores'
        : inicio && sesion.usuario
          ? 'Recomendados para vos'
          : 'Destacados';
    return `<div class="iv-feature-track" tabindex="0" aria-label="${etiqueta}">
        ${filas
            .map(
                (e, i) => `<div class="iv-feature-item">
            <a href="${ruta('evento', e.id_evento)}" class="iv-feature-slide" aria-label="${i + 1} de ${filas.length}. ${seguro(e.titulo)}">
                <img src="${portadaCatalogo(e)}" loading="${i ? 'lazy' : 'eager'}" alt="">
                <div class="iv-feature-copy">
                    <span class="iv-feature-label">${icono('estrella', 'size-4')}${etiqueta}</span>
                    <div class="flex items-center gap-2 text-xs font-semibold"><span class="truncate">${seguro(e.categoria)}</span> · ${anterior ? 'Finalizado' : precio(e)}${inicio && anterior ? ' · ' + precio(e) : ''}</div>
                    <h2>${seguro(e.titulo)}</h2>
                    <p>${icono('calendario', 'size-4')}${seguro(fechaCatalogo(e))}</p>
                    <p>${icono('pin', 'size-4')}<span class="truncate">${seguro(e.ciudad || e.ciudad_tarjeta || e.nombre_lugar || 'Colonia')}</span></p>
                    <span class="iv-feature-cta">Ver evento ${icono('flecha', 'size-4')}</span>
                </div>
            </a>
            ${inicio ? botonGuardarCatalogo(e) : ''}
        </div>`
            )
            .join('')}
    </div>
    ${
        filas.length > 1
            ? `<div class="iv-feature-arrows">
        <button type="button" data-paso="-1" aria-label="Destacado anterior">${icono('flecha', 'size-5 rotate-180')}</button>
        <span aria-live="polite">1 / ${filas.length}</span>
        <button type="button" data-paso="1" aria-label="Destacado siguiente">${icono('flecha')}</button>
    </div>`
            : ''
    }`;
}

function montarDestacados(filas, inicio = false) {
    const marco = document.getElementById('destacados');
    marco.hidden = !filas.length;
    marco.innerHTML = destacadosCatalogo(filas, inicio);
    if (filas.length < 2) return;
    const carril = marco.querySelector('.iv-feature-track');
    const indicador = marco.querySelector('[aria-live]');
    const actual = () => Math.round(carril.scrollLeft / carril.clientWidth);
    carril.addEventListener(
        'scroll',
        () => {
            const texto = `${actual() + 1} / ${filas.length}`;
            if (indicador.textContent !== texto) indicador.textContent = texto;
        },
        { passive: true }
    );
    function avanzar(paso) {
        const destino = (actual() + paso + filas.length) % filas.length;
        carril.scrollTo({ left: destino * carril.clientWidth });
    }
    marco
        .querySelectorAll('[data-paso]')
        .forEach((b) => b.addEventListener('click', () => avanzar(Number(b.dataset.paso))));
    carril.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        avanzar(e.key === 'ArrowLeft' ? -1 : 1);
    });
}

function interfazCatalogo() {
    const categorias = [...new Set(sesion.categorias.map((c) => c.nombre))];
    return `<header class="mb-4 flex items-center justify-between gap-2">
        <h1 class="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Eventos</h1>
        <div class="flex items-center gap-2">
            <button class="iv-btn-light hidden sm:inline-flex" data-accion="invitacion">${icono('entrada', 'size-4')} Tengo un código</button>
            <a class="iv-btn-light" href="${ruta('mapa')}">${icono('mapa', 'size-4')}Ver mapa</a>
        </div>
    </header>
    <div class="mb-4 flex flex-wrap items-center gap-3">
        <div class="flex min-w-0 basis-full gap-2 lg:flex-1">
            <label class="relative min-w-0 flex-1">
                <span class="pointer-events-none absolute left-3 top-3 text-violet-600 dark:text-iv-accent">${icono('buscar')}</span>
                <input id="buscar-eventos" class="iv-input pl-10" type="search" maxlength="150" enterkeyhint="search" placeholder="Buscar eventos" aria-label="Buscar eventos, categorías o lugares">
            </label>
            <button type="button" id="abrir-filtros" class="iv-btn-light relative px-3" aria-label="Filtros" aria-expanded="false" aria-controls="filtros-eventos">${icono('ajustes')}<span class="hidden sm:inline">Filtros</span></button>
        </div>
        <div class="iv-quick-dates" role="group" aria-label="Filtros rápidos">
            ${[
                ['hoy', 'Hoy'],
                ['manana', 'Mañana'],
                ['finde', 'Este finde'],
                ['gratis', 'Gratis'],
            ]
                .map(
                    ([k, n]) =>
                        `<button type="button" data-rapido="${k}" aria-pressed="false">${n}</button>`
                )
                .join('')}
        </div>
    </div>
    <form id="filtros-eventos" class="iv-profile-card mb-4" hidden>
        <div class="grid grid-cols-2 gap-3 md:grid-cols-5">
            <label class="iv-label col-span-2 md:col-span-1">Categoría<select class="iv-input" name="categoria"><option value="">Todas</option>${categorias.map((c) => `<option>${seguro(c)}</option>`).join('')}</select></label>
            <label class="iv-label">Cuándo<select class="iv-input" name="fecha"><option value="todas">Sin filtro</option><option value="hoy">Hoy</option><option value="manana">Mañana</option><option value="finde">Este finde</option><option value="semana">Próximos 7 días</option></select></label>
            <label class="iv-label">Entrada<select class="iv-input" name="precio"><option value="todos">Todas</option><option value="gratis">Gratis</option><option value="pago">De pago</option></select></label>
            <label class="iv-label">Orden<select class="iv-input" name="orden"><option value="sugerido">Sugerido</option><option value="fecha">Por fecha</option><option value="popular">Más participantes</option><option value="precio">Menor precio</option><option value="cerca">Más cerca de mí</option></select></label>
            <label class="iv-label">Distancia<select class="iv-input" name="radio"><option value="todos">Cualquiera</option>${[2, 5, 20, 50].map((n) => `<option value="${n}">Hasta ${n} km</option>`).join('')}</select></label>
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button type="button" class="iv-btn-light mr-auto px-2 text-xs sm:hidden" data-accion="invitacion">Tengo un código</button>
            <button type="button" class="iv-btn-light px-3" id="limpiar-filtros">Limpiar</button>
            <button class="iv-btn px-3" type="submit">Listo</button>
        </div>
    </form>
    <section id="destacados" class="iv-feature" aria-label="Destacados" aria-roledescription="carrusel" hidden></section>
    <section id="explorar-listado" class="scroll-mt-5" aria-label="Catálogo de eventos">
        <div class="iv-catalog-navigation">
            <div class="iv-catalog-period" role="group" aria-label="Estado de los eventos">
                <button type="button" data-periodo="proximos">Próximos <span></span></button>
                <button type="button" data-periodo="pasados">Finalizados <span></span></button>
            </div>
            <div class="iv-catalog-groups" role="group" aria-label="Selección de eventos">
                <button type="button" data-grupo="todos">Todos</button>
                <button type="button" data-grupo="personal">${icono('estrella', 'size-4')}Para vos</button>
                <button type="button" data-grupo="cerca">${icono('pin', 'size-4')}Cerca tuyo</button>
            </div>
        </div>
        <div id="localidad-catalogo" class="mt-3" hidden><label class="iv-label sm:max-w-sm">Localidad<select class="iv-input" id="ciudad-catalogo"><option value="">Elegí una localidad</option>${sesion.ciudades.map((c) => `<option>${seguro(c)}</option>`).join('')}</select></label></div>
        <div class="my-3 flex items-center justify-between gap-2 text-sm">
            <p id="resultados-info" role="status" class="iv-muted m-0"></p>
            <button type="button" class="iv-catalog-clear" data-limpiar-busqueda hidden>Limpiar filtros</button>
        </div>
        <div id="lista-eventos" tabindex="-1" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"></div>
        <nav id="paginas-eventos" class="mt-6 flex flex-wrap items-center justify-center gap-3" aria-label="Páginas de eventos"></nav>
    </section>`;
}

// Solo aceptar los filtros públicos de los enlaces de Inicio. Las coordenadas
// se piden al navegador y nunca se recuperan de una URL ni del historial.
function filtrosEnlaceCatalogo(params, sesion) {
    const f = { ...filtrosIniciales };
    f.texto = (params.get('texto') || '').trim().slice(0, 150);
    const categoria = params.get('categoria');
    if (sesion.categorias.some((c) => c.nombre === categoria)) f.categoria = categoria;
    if (['hoy', 'manana', 'finde', 'semana'].includes(params.get('fecha'))) f.fecha = params.get('fecha');
    if (params.get('precio') === 'gratis') f.precio = 'gratis';
    if (params.get('grupo') === 'cerca' && sesion.ciudades.includes(params.get('ciudad'))) {
        f.grupo = 'cerca';
        f.ciudad = params.get('ciudad');
    }
    if (['proximos', 'pasados'].includes(params.get('periodo'))) f.periodo = params.get('periodo');
    if (f.fecha !== 'todas') f.periodo = 'proximos';
    return f;
}

function iniciarCatalogo() {
    contenido.className = 'mx-auto max-w-7xl p-4 sm:p-6';
    contenido.innerHTML = interfazCatalogo();
    const el = (id) => document.getElementById(id);
    const buscar = el('buscar-eventos'),
        form = el('filtros-eventos'),
        abrir = el('abrir-filtros');
    const info = el('resultados-info'),
        lista = el('lista-eventos'),
        nav = el('paginas-eventos');
    const localidad = el('ciudad-catalogo');
    const limpiar = contenido.querySelector('[data-limpiar-busqueda]');
    const anterior = history.state?.catalogo;
    const estado = anterior
        ? { ...filtrosIniciales, ...anterior.filtros }
        : filtrosEnlaceCatalogo(parametros, sesion);
    let turno = 0,
        temporizador;
    const hayFiltros = () =>
        Boolean(
            estado.texto ||
                estado.categoria ||
                estado.fecha !== 'todas' ||
                estado.precio !== 'todos' ||
                estado.orden !== 'sugerido' ||
                estado.radio !== 'todos'
        );

    function desplegar(abierto) {
        form.hidden = !abierto;
        abrir.setAttribute('aria-expanded', String(abierto));
    }
    function sincronizar() {
        for (const campo of form.querySelectorAll('select')) campo.value = estado[campo.name];
        localidad.value = estado.ciudad;
        el('localidad-catalogo').hidden = estado.grupo !== 'cerca';
        limpiar.hidden = !hayFiltros() && estado.grupo === 'todos';
        abrir.classList.toggle(
            'iv-active-filter',
            Boolean(
                estado.categoria ||
                    estado.precio === 'pago' ||
                    estado.fecha === 'semana' ||
                    estado.orden !== 'sugerido' ||
                    estado.radio !== 'todos'
            )
        );
        for (const b of contenido.querySelectorAll('[data-rapido]'))
            b.setAttribute(
                'aria-pressed',
                String(
                    b.dataset.rapido === 'gratis'
                        ? estado.precio === 'gratis'
                        : estado.fecha === b.dataset.rapido
                )
            );
        for (const b of contenido.querySelectorAll('[data-grupo]'))
            b.setAttribute('aria-pressed', String(estado.grupo === b.dataset.grupo));
    }
    function periodos(periodo, cuentas) {
        for (const b of contenido.querySelectorAll('[data-periodo]')) {
            b.setAttribute('aria-pressed', String(b.dataset.periodo === periodo));
            b.querySelector('span').textContent = cuentas?.[b.dataset.periodo] ?? '';
        }
    }
    function mensaje(d) {
        const notas = [];
        if (estado.grupo === 'personal') {
            if (d.personalizado) notas.push('Según tus intereses');
            else
                notas.push(
                    (estado.orden === 'sugerido' ? 'Populares · ' : '') +
                        (sesion.usuario
                            ? `<a href="${ruta('perfil')}#intereses">Elegí intereses en tu perfil</a>`
                            : `<a href="${ruta('login')}">Ingresá para personalizar</a>`)
                );
        }
        if (
            estado.periodo === 'auto' &&
            d.periodo === 'pasados' &&
            !hayFiltros() &&
            estado.grupo === 'todos'
        )
            notas.push('No hay eventos próximos por ahora.');
        if (estado.fecha === 'semana') notas.push('Próximos 7 días');
        if (estado.fecha === 'finde') notas.push('De viernes a domingo');
        if (estado.categoria) notas.push(seguro(estado.categoria));
        if (estado.precio === 'pago') notas.push('De pago');
        if (estado.radio !== 'todos') notas.push('Hasta ' + seguro(estado.radio) + ' km');
        if (estado.orden !== 'sugerido')
            notas.push(seguro(form.elements.orden.selectedOptions[0].textContent));
        if (d.paginas > 1) notas.push('Página ' + d.pagina + ' de ' + d.paginas);
        return notas.join(' · ');
    }
    function paginar(d) {
        nav.innerHTML =
            d.paginas > 1
                ? `<button type="button" class="iv-btn-light" ${d.pagina <= 1 ? 'disabled' : ''} data-pagina="${d.pagina - 1}">${icono('volver', 'size-4')} Anterior</button>
            <span class="iv-muted text-sm">${d.pagina} / ${d.paginas}</span>
            <button type="button" class="iv-btn-light" ${d.pagina >= d.paginas ? 'disabled' : ''} data-pagina="${d.pagina + 1}">Siguiente ${icono('flecha', 'size-4')}</button>`
                : '';
    }
    function actualizar(numero = 1, demora = 0, mover = false) {
        clearTimeout(temporizador);
        const actual = ++turno;
        sincronizar();
        // No guardar coordenadas ni repetir pedidos de ubicación al volver a la página.
        const memoria = { ...estado, radio: 'todos' };
        if (memoria.orden === 'cerca') memoria.orden = 'sugerido';
        history.replaceState({ ...history.state, catalogo: { filtros: memoria, numero } }, '');
        nav.replaceChildren();
        if (estado.grupo === 'cerca' && !estado.ciudad) {
            montarDestacados([]);
            lista.replaceChildren();
            lista.removeAttribute('aria-busy');
            periodos(estado.periodo === 'auto' ? 'proximos' : estado.periodo);
            info.textContent = 'Elegí una localidad para ver sus eventos.';
            localidad.focus({ preventScroll: true });
            return;
        }
        lista.setAttribute('aria-busy', 'true');
        info.textContent = 'Buscando eventos…';
        const destacar = numero === 1 && !hayFiltros() && estado.grupo === 'todos';
        if (!destacar) montarDestacados([]);
        const consultar = async () => {
            try {
                const gps = (estado.radio !== 'todos' || estado.orden === 'cerca') && miUbicacion;
                const d = await api('catalogo', '', undefined, {
                    ...estado,
                    pagina: numero,
                    destacar: destacar ? '1' : '0',
                    ...(gps ? { lat: gps.lat, lng: gps.lng } : {}),
                });
                if (actual !== turno) return;
                eventos = d.eventos;
                montarDestacados(d.destacados || []);
                periodos(d.periodo, d.cuentas);
                info.innerHTML = mensaje(d);
                if (eventos.length) lista.innerHTML = eventos.map(tarjetaCatalogo).join('');
                else {
                    const otro = d.periodo === 'proximos' ? 'pasados' : 'proximos';
                    const accion = d.cuentas[otro]
                        ? `<button class="iv-btn-light mt-3" data-cambiar="${otro}">Ver ${otro === 'pasados' ? 'finalizados' : 'próximos'}</button>`
                        : estado.grupo !== 'todos' || hayFiltros()
                          ? '<button class="iv-btn-light mt-3" data-limpiar-busqueda>Ver todos los eventos</button>'
                          : '';
                    lista.innerHTML = `<div class="iv-empty col-span-full"><p class="m-0 font-semibold">${d.periodo === 'pasados' ? 'No hay eventos finalizados.' : 'No hay eventos próximos.'}</p>${accion}</div>`;
                }
                paginar(d);
                if (mover) {
                    lista.focus({ preventScroll: true });
                    el('explorar-listado').scrollIntoView({ block: 'start' });
                }
            } catch (error) {
                if (actual !== turno) return;
                info.textContent = error.message;
                montarDestacados([]);
                lista.replaceChildren();
                nav.innerHTML = `<button class="iv-btn-light" data-pagina="${numero}">Volver a intentar</button>`;
            } finally {
                if (actual === turno) lista.removeAttribute('aria-busy');
            }
        };
        if (demora) temporizador = setTimeout(consultar, demora);
        else consultar();
    }
    buscar.value = estado.texto;
    buscar.addEventListener('input', () => {
        estado.texto = buscar.value.trim();
        actualizar(1, 250);
    });
    buscar.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') buscar.blur();
    });
    abrir.addEventListener('click', () => desplegar(form.hidden));
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        desplegar(false);
        abrir.focus({ preventScroll: true });
    });
    form.addEventListener('change', async (e) => {
        const campo = e.target;
        if (
            ((campo.name === 'radio' && campo.value !== 'todos') ||
                (campo.name === 'orden' && campo.value === 'cerca')) &&
            !miUbicacion
        ) {
            const elegido = campo.value;
            try {
                await localizar();
            } catch (error) {
                aviso(error.message);
                campo.value = estado[campo.name];
                return;
            }
            if (campo.value !== elegido) return;
        }
        estado[campo.name] = campo.value;
        if (campo.name === 'fecha' && estado.fecha !== 'todas') estado.periodo = 'proximos';
        actualizar();
    });
    localidad.addEventListener('change', () => {
        estado.ciudad = localidad.value;
        actualizar();
    });
    el('limpiar-filtros').addEventListener('click', () => {
        Object.assign(estado, filtrosIniciales);
        buscar.value = '';
        actualizar();
    });
    contenido.addEventListener('click', (e) => {
        const boton = e.target.closest('button');
        if (!boton) return;
        const { rapido, grupo, periodo, cambiar, pagina: numero } = boton.dataset;
        if (numero) return actualizar(Number(numero), 0, true);
        if (rapido === 'gratis') estado.precio = estado.precio === 'gratis' ? 'todos' : 'gratis';
        else if (rapido) {
            estado.fecha = estado.fecha === rapido ? 'todas' : rapido;
            estado.periodo = estado.fecha === 'todas' ? 'auto' : 'proximos';
        } else if (grupo) {
            estado.grupo = grupo;
            if (grupo === 'cerca' && !estado.ciudad) estado.ciudad = sesion.ciudadPerfil || '';
        } else if (periodo || cambiar) {
            estado.periodo = periodo || cambiar;
            if (estado.periodo === 'pasados') estado.fecha = 'todas';
        } else return;
        actualizar(1, 0, Boolean(cambiar));
    });
    if (!anterior && parametros.get('orden') === 'cerca') {
        info.textContent = 'Consultando tu ubicación…';
        const consulta = turno;
        localizar()
            .then(() => {
                if (turno !== consulta) return;
                estado.orden = 'cerca';
                actualizar();
            })
            .catch((error) => {
                if (turno !== consulta) return;
                aviso(error.message);
                estado.grupo = 'cerca';
                const ciudad = parametros.get('ciudad');
                estado.ciudad = sesion.ciudades.includes(ciudad) ? ciudad : sesion.ciudadPerfil || '';
                actualizar();
            });
    } else actualizar(anterior?.numero || 1);
}
