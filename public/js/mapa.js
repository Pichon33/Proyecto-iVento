'use strict';
const porId = (id) => document.getElementById(id);
const filtroInicialMapa = {
    texto: '',
    categoria: '',
    fecha: 'todas',
    precio: 'todos',
    orden: 'fecha',
    radio: 'todos',
};
let filtro = { ...filtroInicialMapa },
    mapa,
    zona,
    elegido,
    grupoActivo,
    filasMapa = [],
    borrarPines = [],
    borrarUbicacion;
const ocultas = new Set();
const rapidosMapa = {
    todos: 'Todos',
    hoy: 'Hoy',
    manana: 'Mañana',
    finde: 'Este finde',
    gratis: 'Gratis',
    cerca: 'Cerca mío',
};
const enTelefono = () => matchMedia('(max-width:980px)').matches;
function camposMapa() {
    const opciones = (valores) =>
        Object.entries(valores)
            .map(([k, v]) => `<option value="${seguro(k)}">${seguro(v)}</option>`)
            .join('');
    const categorias = [...new Set(sesion.categorias.map((c) => c.nombre))];
    const campos = [
        [
            'categoria',
            'Categoría',
            { '': 'Todas las categorías', ...Object.fromEntries(categorias.map((c) => [c, c])) },
        ],
        [
            'fecha',
            'Cuándo',
            {
                todas: 'Todas las fechas',
                proximos: 'Próximos',
                hoy: 'Hoy',
                manana: 'Mañana',
                finde: 'Este finde',
                semana: 'Próximos 7 días',
                pasados: 'Finalizados',
            },
        ],
        ['precio', 'Entrada', { todos: 'Cualquier precio', gratis: 'Gratis', pago: 'De pago' }],
        [
            'orden',
            'Orden',
            {
                fecha: 'Por fecha',
                popular: 'Más participantes',
                precio: 'Menor precio',
                cerca: 'Más cerca de mí',
            },
        ],
        [
            'radio',
            'Distancia',
            {
                todos: 'Cualquier distancia',
                2: 'Hasta 2 km',
                5: 'Hasta 5 km',
                20: 'Hasta 20 km',
                50: 'Hasta 50 km',
            },
        ],
    ];
    return `<div class="iv-map-search">
        <label class="relative min-w-0 flex-1"><span class="absolute left-3 top-3 text-violet-600 dark:text-iv-accent">${icono('buscar')}</span>
        <input id="buscar-eventos" type="search" class="iv-input pl-10" placeholder="Buscar eventos o lugares" aria-label="Buscar eventos, categorías, ciudades o lugares"></label>
        <button class="iv-btn-light" id="abrir-filtros" aria-label="Filtros" aria-expanded="false" aria-controls="filtros-eventos">${icono('ajustes')}<span class="max-sm:hidden">Filtros</span><span id="total-filtros" hidden></span></button>
        <div class="iv-map-quick">${Object.entries(rapidosMapa)
            .map(
                ([k, t]) =>
                    `<button class="iv-chip" data-rapido="${k}">${k === 'cerca' ? icono('ubicacion', 'size-4') : ''}${t}</button>`
            )
            .join('')}</div>
    </div>
    <form id="filtros-eventos" class="iv-panel mb-3 grid grid-cols-2 gap-3 lg:grid-cols-5" hidden>
        ${campos.map(([k, t, v]) => `<label class="iv-label min-w-0 ${k === 'categoria' ? 'col-span-2 lg:col-span-1' : ''}">${t}<select class="iv-input" name="${k}">${opciones(v)}</select></label>`).join('')}
        <div class="col-span-full flex flex-wrap items-center gap-2">
            <button type="button" class="iv-chip mr-auto" data-accion="invitacion">Tengo un código</button>
            <button type="button" class="iv-btn-light" id="limpiar-filtros">Limpiar filtros</button>
            <button class="iv-btn">Ver resultados</button>
        </div>
    </form>`;
}

function interfazMapa() {
    const grupos = { ...gruposMapa };
    if (sesion.cortesPublicos) grupos.cortes = ['Cortes vigentes', 'mapa', '#db2777'];
    const ciudad = sesion.ciudadPerfil || 'Juan Lacaze';
    return `${camposMapa()}
    <div class="iv-map-layout" id="distribucion-mapa" data-panel="medio">
        <section class="iv-map-shell" id="mapa-contenedor" aria-label="Mapa interactivo de eventos">
            <div id="mapa"></div>
            <div class="iv-map-tools">
                ${controlMapa('capas-mapa', 'Capas del mapa', 'capas', 'aria-controls="leyenda-mapa" aria-expanded="false"')}
                ${controlMapa('mapa-completo', 'Pantalla completa', 'ampliar', 'aria-pressed="false"')}
                ${controlMapa('volver-ciudad', 'Volver a ' + ciudad, 'pin')}
                ${controlMapa('mi-ubicacion', 'Mostrar mi ubicación', 'ubicacion')}
                <div class="hidden flex-col gap-1 lg:flex">${controlMapa('mas-zoom', 'Acercar', 'mas')}${controlMapa('menos-zoom', 'Alejar', 'menos')}</div>
            </div>
            <div class="iv-map-legend" id="leyenda-mapa" hidden>
                <strong>Capas del mapa</strong>
                <button type="button" class="iv-chip" id="ver-uruguay">${icono('mapa', 'size-4')}Ver todo Uruguay</button>
                ${Object.entries(grupos)
                    .map(
                        ([k, [t, i, c]]) =>
                            `<label><input type="checkbox" data-capa="${k}" checked><span style="color:${c}">${icono(i, 'size-4')}</span>${t}</label>`
                    )
                    .join('')}
            </div>
            <button class="iv-btn-light iv-open-list" id="mostrar-lista">${iconoMapa(dibujosMapa.lista)}Eventos</button>
            <button id="buscar-zona" class="iv-btn-light" hidden>${icono('buscar', 'size-4')}Buscar en esta zona</button>
            ${creditosMapa}
        </section>
        <section class="iv-eventos-panel" aria-labelledby="titulo-mapa">
            <div class="iv-map-handle" id="tirador-mapa">
                <div class="min-w-0 flex-1">
                    <h1 id="titulo-mapa">${icono('brujula')}Eventos en la zona</h1>
                    <p id="resultados-info" aria-live="polite"></p>
                </div>
                <button class="iv-icon" id="alternar-eventos" aria-controls="lista-eventos" aria-label="Ocultar lista de eventos">${iconoMapa(dibujosMapa.plegar)}</button>
            </div>
            <div id="lista-eventos"></div>
            <div class="iv-map-list-footer"><a href="${ruta('eventos')}">Ver todos los eventos ${icono('flecha', 'size-4')}</a></div>
        </section>
    </div>`;
}

function dentroDeZona(e, limites) {
    if (!limites) return true;
    const [o, s, este, n] = limites;
    return tienePunto(e) && e.lng >= o && e.lng <= este && e.lat >= s && e.lat <= n;
}
function tienePunto(e) {
    return Number.isFinite(e.lat) && Number.isFinite(e.lng);
}
function filtrarEventos(ciudadPrioritaria = null) {
    const normalizar = (s) =>
        s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
    const texto = normalizar(filtro.texto.trim());
    const filas = eventos.filter((e) => {
        if (ocultas.has(grupoMapa(e)) || !dentroDeZona(e, zona)) return false;
        if (grupoActivo && !grupoActivo.includes(e.id_evento)) return false;
        if (
            texto &&
            !normalizar(
                [
                    e.titulo,
                    e.descripcion,
                    e.categoria,
                    e.ciudad || e.ciudad_tarjeta,
                    e.nombre_lugar,
                    e.direccion,
                ].join(' ')
            ).includes(texto)
        )
            return false;
        if (filtro.categoria && e.categoria !== filtro.categoria) return false;
        if (!fechaEnFiltro(e, filtro.fecha, sesion.hoy)) return false;
        if (filtro.precio === 'gratis' && Number(e.precio_uyu) !== 0) return false;
        if (filtro.precio === 'pago' && Number(e.precio_uyu) <= 0) return false;
        return filtro.radio === 'todos' || distancia(e) <= Number(filtro.radio);
    });
    return filas.sort((a, b) => {
        if (ciudadPrioritaria) {
            const local = (e) =>
                (e.ciudad || e.ciudad_tarjeta?.replace(/ \(aprox\.\)$/, '')) === ciudadPrioritaria;
            const prioridad = Number(local(b)) - Number(local(a));
            if (prioridad) return prioridad;
        }
        if (filtro.orden === 'cerca') return distancia(a) - distancia(b);
        if (filtro.orden === 'precio') return a.precio_uyu - b.precio_uyu;
        if (filtro.orden === 'popular') return b.asistentes - a.asistentes;
        return (
            Number(a.pasado) - Number(b.pasado) ||
            (a.pasado ? b.fecha.localeCompare(a.fecha) : a.fecha.localeCompare(b.fecha))
        );
    });
}

function tarjetaMapa(e) {
    const [, ico, color] = gruposMapa[grupoMapa(e)];
    const lugar = [e.ciudad || e.ciudad_tarjeta, e.nombre_lugar].filter(Boolean).join(' · ');
    const estado = Number(e.cancelado)
        ? 'Cancelado'
        : e.estado !== 'Aprobado'
          ? e.estado
          : e.pasado
            ? 'Finalizado'
            : e.fecha === sesion.hoy
              ? 'Hoy'
              : e.fecha < sesion.hoy
                ? 'En curso'
                : '';
    return `<article class="iv-map-card" data-plan="${e.id_evento}" data-elegido="${elegido === e.id_evento}">
        <button class="iv-map-pick" data-ubicar="${e.id_evento}" aria-pressed="${elegido === e.id_evento}" aria-label="${tienePunto(e) ? 'Ubicar' : 'Seleccionar'} ${seguro(e.titulo)}">
            <span class="iv-map-photo"><img src="${portadaCatalogo(e)}" loading="lazy" alt=""><span style="background:${color}">${icono(ico, 'size-4')}</span></span>
            <span class="min-w-0 flex-1">
                <small class="block truncate pr-6 font-semibold text-violet-700 dark:text-iv-accent">${seguro(e.categoria)}</small>
                <strong class="my-1 line-clamp-2 text-base leading-tight">${seguro(e.titulo)}</strong>
                <span>${icono('calendario', 'size-3.5')}${seguro(fechaBonita(e.fecha))} · ${seguro(e.hora.slice(0, 5))}</span>
                <span>${icono('pin', 'size-3.5')}<span class="truncate">${seguro(lugar || 'Lugar a confirmar')}</span></span>
            </span>
        </button>
        <button class="iv-map-save" data-accion="favorito" data-id="${e.id_evento}" aria-pressed="${Boolean(e.favorito)}" aria-label="${e.favorito ? 'Quitar de guardados' : 'Guardar'} ${seguro(e.titulo)}">${icono('corazon', 'size-4')}</button>
        <div class="iv-map-card-foot">
            <strong>${precio(e)}</strong>
            ${Number(e.valoracion) ? `<span class="flex items-center gap-1"><span class="text-amber-500">★</span>${Number(e.valoracion).toFixed(1)}</span>` : ''}
            <small>${seguro(estado)}</small>
            <a href="${ruta('evento', e.id_evento)}">Ver evento ${icono('flecha', 'size-4')}</a>
        </div>
    </article>`;
}

// Agrupar por distancia en pantalla funciona también con el mapa de respaldo.
// El evento elegido conserva su pin aunque comparta dirección con otros planes.
function agruparMapa(filas, proyectar, activo) {
    const celdas = new Map(),
        grupos = [],
        paso = 46;
    for (const e of filas) {
        if (!tienePunto(e)) continue;
        const { x, y } = proyectar(puntoDe(e));
        const i = Math.floor(x / paso),
            j = Math.floor(y / paso);
        let grupo;
        for (let a = i - 1; a <= i + 1 && !grupo; a++)
            for (let b = j - 1; b <= j + 1 && !grupo; b++) {
                grupo = celdas.get(a + ',' + b)?.find((g) => Math.hypot(x - g.x, y - g.y) < paso);
            }
        if (!grupo) {
            grupo = { x, y, eventos: [], centro: puntoDe(e) };
            grupos.push(grupo);
            const k = i + ',' + j;
            if (!celdas.has(k)) celdas.set(k, []);
            celdas.get(k).push(grupo);
        }
        grupo.eventos.push(e);
        if (e.id_evento === activo) grupo.centro = puntoDe(e);
    }
    return grupos;
}

function marcadorMapa(grupo) {
    const lista = grupo.eventos;
    const actual = lista.find((e) => e.id_evento === elegido);
    const el = document.createElement('button');
    el.className = 'iv-map-pin';
    el.type = 'button';
    if (lista.length > 1 && !actual) {
        el.innerHTML = `<span class="iv-map-count">${lista.length}</span>`;
        el.title = `Ver ${lista.length} eventos agrupados`;
    } else {
        const e = actual || lista[0],
            [, ico, color] = gruposMapa[grupoMapa(e)];
        el.style.setProperty('--pin', color);
        el.setAttribute('aria-pressed', String(Boolean(actual)));
        el.title = e.titulo;
        el.innerHTML = `<span class="iv-map-dot">${icono(ico)}</span>${lista.length > 1 ? `<b>${lista.length}</b>` : ''}`;
        if (lista.length > 1) el.title += ` · ${lista.length} eventos`;
    }
    el.setAttribute('aria-label', el.title);
    el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (lista.length === 1) return seleccionarMapa(lista[0].id_evento, true);
        if (
            !actual &&
            mapa.zoom() < 18.9 &&
            lista.some((e) => e.lat !== lista[0].lat || e.lng !== lista[0].lng)
        ) {
            return mapa.ver(grupo.centro, Math.min(19, mapa.zoom() + 2));
        }
        grupoActivo = lista.map((e) => e.id_evento);
        elegido = null;
        cambiarPanel('abierto');
        actualizarExploracion();
    });
    return el;
}
function actualizarMarcadores() {
    borrarPines.forEach((borrar) => borrar());
    borrarPines = agruparMapa(filasMapa, mapa.proyectar, elegido).map((g) =>
        mapa.pin(g.centro, marcadorMapa(g))
    );
}
function marcarUbicacion() {
    borrarUbicacion?.();
    const punto = document.createElement('span');
    punto.className = 'iv-map-myself';
    punto.title = 'Tu ubicación';
    borrarUbicacion = mapa.pin(puntoDe(miUbicacion), punto);
}
function dibujarRecorridos() {
    const lineas = filasMapa
        .filter((e) => Array.isArray(e.recorrido) && e.recorrido.length >= 2)
        .map((e) => ({ puntos: e.recorrido, color: gruposMapa[grupoMapa(e)][2] }));
    if (sesion.cortesPublicos && !ocultas.has('cortes')) {
        for (const c of sesion.cortes) {
            try {
                const puntos = JSON.parse(c.recorrido || '[]');
                if (Array.isArray(puntos) && puntos.length >= 2)
                    lineas.push({
                        puntos,
                        color: '#db2777',
                        aviso: `<strong>Corte de calle vigente</strong><p>${seguro(c.ciudad)} · ${seguro(c.descripcion)}</p><small>${seguro(c.fecha_inicio)} a ${seguro(c.fecha_fin)}</small>`,
                    });
            } catch {
                /* Un recorrido incompleto no impide ver los demás. */
            }
        }
    }
    mapa.recorridos(lineas);
}
function seleccionarMapa(id, desdePin) {
    const e = filasMapa.find((e) => e.id_evento === id);
    if (!e) return;
    elegido = id;
    porId('buscar-zona').hidden = true;
    const lista = porId('lista-eventos');
    for (const card of lista.children) {
        const activo = Number(card.dataset.plan) === id;
        card.dataset.elegido = String(activo);
        card.querySelector('[data-ubicar]').setAttribute('aria-pressed', activo);
    }
    cambiarPanel('medio');
    const tarjeta = lista.querySelector(`[data-plan="${id}"]`);
    if (desdePin || enTelefono()) {
        lista.scrollTo({ top: tarjeta.offsetTop - 8, behavior: movimientoMapa() });
    }
    actualizarMarcadores();
    if (tienePunto(e)) mapa.ver(puntoDe(e), Math.max(mapa.zoom(), desdePin ? 14 : 16));
    else aviso('El evento todavía no tiene un punto en el mapa.');
}
function movimientoMapa() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}

function sincronizarFiltros() {
    const form = porId('filtros-eventos');
    for (const k of Object.keys(filtro)) {
        if (k === 'texto') porId('buscar-eventos').value = filtro[k];
        else form.elements[k].value = filtro[k];
    }
    const total =
        Object.keys(filtro).filter((k) => k !== 'texto' && filtro[k] !== filtroInicialMapa[k]).length +
        ocultas.size;
    porId('total-filtros').hidden = !total;
    porId('total-filtros').textContent = total;
    for (const b of contenido.querySelectorAll('[data-rapido]')) {
        const k = b.dataset.rapido;
        const activo =
            k === 'todos'
                ? !total && !filtro.texto && !zona && !grupoActivo
                : k === 'gratis'
                  ? filtro.precio === 'gratis'
                  : k === 'cerca'
                    ? filtro.radio === '5'
                    : filtro.fecha === k;
        b.setAttribute('aria-pressed', activo);
    }
    for (const capa of contenido.querySelectorAll('[data-capa]'))
        capa.checked = !ocultas.has(capa.dataset.capa);
}

function actualizarExploracion() {
    filasMapa = filtrarEventos(sesion.ciudadPerfil);
    if (!filasMapa.some((e) => e.id_evento === elegido)) elegido = null;
    const lista = porId('lista-eventos');
    lista.innerHTML = filasMapa.length
        ? filasMapa.map(tarjetaMapa).join('')
        : vacioBruno('Sin eventos para estos filtros', 'Probá con otra fecha o ampliá la zona.', true);
    lista.scrollTop = 0;
    const activos = filasMapa.filter(
        (e) => !e.pasado && !Number(e.cancelado) && e.estado === 'Aprobado'
    ).length;
    const cuantos = filasMapa.length;
    const salir = grupoActivo ? 'Ver todos los puntos' : zona ? 'Quitar zona' : '';
    const estado = activos
        ? activos === 1
            ? '1 activo'
            : activos + ' activos'
        : cuantos && filasMapa.every((e) => e.pasado)
          ? 'Todos finalizados'
          : '';
    porId('resultados-info').innerHTML =
        `${cuantos} ${cuantos === 1 ? 'evento' : 'eventos'}${salir ? ` · <button id="quitar-zona">${salir}</button>` : estado ? ' · ' + estado : ''}`;
    sincronizarFiltros();
    if (mapa) {
        actualizarMarcadores();
        dibujarRecorridos();
    }
}

function cambiarPanel(valor) {
    const zonaMapa = porId('distribucion-mapa');
    zonaMapa.dataset.panel = valor;
    const cerrado = valor === 'cerrado';
    const boton = porId('alternar-eventos');
    boton.setAttribute('aria-expanded', !cerrado);
    boton.setAttribute(
        'aria-label',
        cerrado
            ? 'Mostrar eventos'
            : enTelefono() && valor === 'medio'
              ? 'Expandir eventos'
              : 'Plegar eventos'
    );
    porId('lista-eventos').inert = cerrado;
    if (mapa) mapa.ajustar();
}

function configurarPanel() {
    const layout = porId('distribucion-mapa'),
        barra = porId('tirador-mapa');
    const niveles = ['cerrado', 'medio', 'abierto'];
    let inicio,
        arrastrado = false;
    barra.addEventListener('pointerdown', (ev) => {
        arrastrado = false;
        if (!enTelefono() || ev.button !== 0 || ev.target.closest('#quitar-zona')) return;
        inicio = { y: ev.clientY, alto: barra.parentElement.offsetHeight };
        barra.setPointerCapture(ev.pointerId);
    });
    barra.addEventListener('pointermove', (ev) => {
        if (!inicio) return;
        const dy = inicio.y - ev.clientY;
        if (Math.abs(dy) < 7 && !arrastrado) return;
        arrastrado = true;
        layout.style.setProperty(
            '--arrastre',
            Math.max(60, Math.min(layout.clientHeight - 52, inicio.alto + dy)) + 'px'
        );
    });
    function terminar(ev) {
        if (!inicio) return;
        const dy = inicio.y - ev.clientY;
        inicio = null;
        layout.style.removeProperty('--arrastre');
        if (!arrastrado || ev.type === 'pointercancel') return;
        const salto = Math.abs(dy) > layout.clientHeight * 0.46 ? 2 : 1;
        const n = niveles.indexOf(layout.dataset.panel) + (Math.abs(dy) > 22 ? Math.sign(dy) * salto : 0);
        cambiarPanel(niveles[Math.max(0, Math.min(2, n))]);
    }
    barra.addEventListener('pointerup', terminar);
    barra.addEventListener('pointercancel', terminar);
    barra.addEventListener('click', (ev) => {
        if (ev.target.closest('#quitar-zona')) {
            if (grupoActivo) grupoActivo = null;
            else zona = null;
            actualizarExploracion();
            return;
        }
        if (arrastrado && ev.detail) return;
        if (!enTelefono() && !ev.target.closest('button')) return;
        const estado = layout.dataset.panel;
        cambiarPanel(
            !enTelefono() || estado === 'abierto' ? 'cerrado' : estado === 'cerrado' ? 'medio' : 'abierto'
        );
    });
    porId('mostrar-lista').addEventListener('click', () => cambiarPanel('medio'));
    const btn = porId('mapa-completo');
    let panelPrevio;
    btn.addEventListener('click', () => {
        const completo = layout.classList.toggle('is-fullscreen');
        document.body.classList.toggle('iv-map-full', completo);
        btn.setAttribute('aria-pressed', completo);
        btn.title = completo ? 'Salir de pantalla completa' : 'Pantalla completa';
        btn.setAttribute('aria-label', btn.title);
        btn.innerHTML = completo ? icono('cerrar') : iconoMapa(dibujosMapa.ampliar);
        if (completo) panelPrevio = layout.dataset.panel;
        cambiarPanel(completo ? 'cerrado' : panelPrevio);
    });
    const capas = porId('capas-mapa');
    const leyenda = porId('leyenda-mapa');
    function abrirCapas(abierto) {
        leyenda.hidden = !abierto;
        capas.setAttribute('aria-expanded', abierto);
    }
    capas.addEventListener('click', () => abrirCapas(leyenda.hidden));
    porId('ver-uruguay').onclick = () => {
        abrirCapas(false);
        capas.focus({ preventScroll: true });
        mapa.pais();
    };
    document.addEventListener('click', (ev) => {
        if (!ev.target.closest('#leyenda-mapa,#capas-mapa')) abrirCapas(false);
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;
        if (!leyenda.hidden) abrirCapas(false);
        else if (layout.classList.contains('is-fullscreen') && !dialogo.open) btn.click();
    });
    matchMedia('(max-width:980px)').addEventListener('change', () => cambiarPanel('medio'));
}

function configurarFiltrosMapa() {
    const form = porId('filtros-eventos'),
        abrir = porId('abrir-filtros');
    function mostrar(abierto) {
        form.hidden = !abierto;
        abrir.setAttribute('aria-expanded', abierto);
    }
    abrir.addEventListener('click', () => mostrar(form.hidden));
    form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        mostrar(false);
        abrir.focus({ preventScroll: true });
    });
    function aplicar() {
        grupoActivo = null;
        actualizarExploracion();
        if (porId('distribucion-mapa').dataset.panel === 'cerrado') cambiarPanel('medio');
    }
    function limpiar() {
        filtro = { ...filtroInicialMapa };
        zona = null;
        ocultas.clear();
        elegido = null;
        aplicar();
    }
    porId('limpiar-filtros').addEventListener('click', limpiar);
    const buscar = porId('buscar-eventos');
    buscar.addEventListener('input', () => {
        filtro.texto = buscar.value;
        aplicar();
    });
    buscar.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') buscar.blur();
    });
    async function cerca() {
        try {
            if (!miUbicacion) await localizar();
            marcarUbicacion();
            zona = null;
            mapa.ver(puntoDe(miUbicacion), 13);
            return true;
        } catch (error) {
            aviso(error.message);
            sincronizarFiltros();
            return false;
        }
    }
    form.addEventListener('change', async (ev) => {
        const { name, value } = ev.target;
        if (
            ((name === 'radio' && value !== 'todos') || (name === 'orden' && value === 'cerca')) &&
            !(await cerca())
        )
            return;
        filtro[name] = value;
        aplicar();
    });
    contenido.querySelectorAll('[data-rapido]').forEach((b) =>
        b.addEventListener('click', async () => {
            const k = b.dataset.rapido;
            if (k === 'todos') return limpiar();
            if (k === 'gratis') filtro.precio = filtro.precio === 'gratis' ? 'todos' : 'gratis';
            else if (k === 'cerca') {
                if (filtro.radio === '5') filtro.radio = 'todos';
                else if (await cerca()) filtro.radio = '5';
                else return;
            } else filtro.fecha = filtro.fecha === k ? 'todas' : k;
            aplicar();
        })
    );
    porId('leyenda-mapa').addEventListener('change', (ev) => {
        const k = ev.target.dataset.capa;
        if (ev.target.checked) ocultas.delete(k);
        else ocultas.add(k);
        aplicar();
    });
    porId('buscar-zona').addEventListener('click', () => {
        zona = mapa.limites();
        porId('buscar-zona').hidden = true;
        aplicar();
    });
    porId('lista-eventos').addEventListener('click', (ev) => {
        const tarjeta = ev.target.closest('[data-ubicar]');
        if (tarjeta) seleccionarMapa(Number(tarjeta.dataset.ubicar), false);
        if (ev.target.closest('a')) guardarVistaMapa();
    });
    porId('volver-ciudad').addEventListener('click', () => {
        zona = null;
        elegido = null;
        filtro.radio = 'todos';
        grupoActivo = null;
        cambiarPanel('medio');
        actualizarExploracion();
        mapa.ver(sesion.centroMapa, zoomCiudad());
    });
    porId('mi-ubicacion').addEventListener('click', async () => {
        try {
            await localizar();
            marcarUbicacion();
            mapa.ver(puntoDe(miUbicacion), 15);
        } catch (error) {
            aviso(error.message);
        }
    });
    porId('mas-zoom').addEventListener('click', () =>
        mapa.ver(mapa.centro(), Math.min(19, mapa.zoom() + 1))
    );
    porId('menos-zoom').addEventListener('click', () =>
        mapa.ver(mapa.centro(), Math.max(4, mapa.zoom() - 1))
    );
}

function guardarVistaMapa() {
    if (!mapa) return;
    // La ubicación precisa solo vive en memoria mientras el mapa está abierto.
    const vista = {
        filtro,
        ocultas: [...ocultas],
        elegido,
        grupoActivo,
        panel: porId('distribucion-mapa').dataset.panel,
        lista: porId('lista-eventos').scrollTop,
        zoom: mapa.zoom(),
        usuario: sesion.usuario?.id,
        ciudad: sesion.ciudadPerfil,
    };
    if (!miUbicacion) Object.assign(vista, { centro: mapa.centro(), zona });
    else {
        const plan = filasMapa.find((e) => e.id_evento === elegido);
        if (plan && tienePunto(plan)) vista.centro = puntoDe(plan);
        else vista.zoom = zoomCiudad();
    }
    history.replaceState({ ...history.state, ivMapa: vista }, '');
    // En navegadores sin Navigation API, la flecha de regreso sigue un enlace.
    try {
        if (!window.navigation) sessionStorage.setItem('iv-regreso-mapa', JSON.stringify(vista));
    } catch {
        /* El historial sigue funcionando con almacenamiento desactivado. */
    }
}

// En la vista pequeña mantener más contexto alrededor de los marcadores.
function zoomCiudad() {
    return enTelefono() ? 14 : 15;
}

function iniciarMapa(vista = {}) {
    const canvas = porId('mapa');
    const inicio = vista.centro || sesion.centroMapa;
    function conectar(base) {
        mapa = base;
        let centro = mapa.centro(),
            zoom = mapa.zoom();
        mapa.mover(() => {
            if (!mapa) return;
            const otro = mapa.centro();
            if (
                Math.abs(centro[0] - otro[0]) + Math.abs(centro[1] - otro[1]) > 0.00001 ||
                Math.abs(zoom - mapa.zoom()) > 0.01
            ) {
                if (
                    !elegido ||
                    !filasMapa.some(
                        (e) =>
                            e.id_evento === elegido &&
                            Math.abs(otro[0] - e.lat) + Math.abs(otro[1] - e.lng) < 0.00002
                    )
                ) {
                    const [o, s, este, n] = mapa.limites();
                    porId('buscar-zona').hidden =
                        o <= -58.5 && s <= -34.98 && este >= -53.18 && n >= -30.08;
                }
                centro = otro;
                if (zoom !== mapa.zoom()) actualizarMarcadores();
                zoom = mapa.zoom();
            }
        });
        if (miUbicacion) marcarUbicacion();
        actualizarMarcadores();
        dibujarRecorridos();
    }
    function desconectar() {
        borrarPines.forEach((fn) => fn());
        borrarPines = [];
        borrarUbicacion?.();
        borrarUbicacion = null;
    }
    montarMapa(canvas, inicio, vista.zoom || zoomCiudad(), conectar, { desconectar });
}

function explorar() {
    let guardado = history.state?.ivMapa;
    try {
        const anterior = document.referrer && new URL(document.referrer);
        if (
            !guardado &&
            anterior.origin === location.origin &&
            anterior.pathname === location.pathname &&
            anterior.searchParams.get('ruta') === 'evento'
        ) {
            guardado = JSON.parse(sessionStorage.getItem('iv-regreso-mapa'));
        }
        sessionStorage.removeItem('iv-regreso-mapa');
    } catch {
        /* Sin almacenamiento de sesión se usan las preferencias del perfil. */
    }
    const vista =
        guardado && guardado.usuario === sesion.usuario?.id && guardado.ciudad === sesion.ciudadPerfil
            ? guardado
            : {};
    if (vista.filtro) {
        filtro = { ...vista.filtro };
        if (!miUbicacion && (filtro.radio !== 'todos' || filtro.orden === 'cerca')) {
            filtro.radio = 'todos';
            if (filtro.orden === 'cerca') filtro.orden = 'fecha';
            aviso('Para volver a filtrar por distancia, tocá «Cerca mío».');
        }
        vista.ocultas.forEach((k) => ocultas.add(k));
        zona = vista.zona;
        grupoActivo = vista.grupoActivo;
        elegido = vista.elegido;
    }
    contenido.className = 'iv-explore';
    contenido.innerHTML = interfazMapa();
    configurarFiltrosMapa();
    configurarPanel();
    const pantallaBaja = enTelefono() && matchMedia('(max-height:600px)').matches;
    cambiarPanel(vista.panel || (pantallaBaja ? 'cerrado' : 'medio'));
    actualizarExploracion();
    const destino =
        !vista.filtro &&
        filasMapa.find((e) => e.id_evento === Number(parametros.get('id')) && tienePunto(e));
    if (destino) {
        elegido = destino.id_evento;
        vista.centro = puntoDe(destino);
        vista.zoom = 16;
        cambiarPanel('medio');
        actualizarExploracion();
        const tarjeta = porId('lista-eventos').querySelector('[data-elegido="true"]');
        porId('lista-eventos').scrollTop = tarjeta.offsetTop - 8;
    } else porId('lista-eventos').scrollTop = vista.lista || 0;
    iniciarMapa(vista);
}
