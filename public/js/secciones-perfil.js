'use strict';

// La API ya entrega los planes en orden de fecha y hora.
function agruparAgenda(planes) {
    const grupos = { proximos: [], intereses: [], pasados: [] };
    for (const e of planes) {
        if (e.pasado) grupos.pasados.push(e);
        else if (e.participacion === 'interesa' && !e.asistencia) grupos.intereses.push(e);
        else grupos.proximos.push(e);
    }
    grupos.pasados.reverse();
    return grupos;
}

function filaAgenda(e) {
    const ciudad = e.ciudad || e.ciudad_tarjeta || e.nombre_lugar;
    const estado = Number(e.cancelado)
        ? 'Cancelado'
        : e.asistencia
          ? 'Asistí'
          : e.participacion === 'espera'
            ? 'En espera'
            : e.participacion === 'interesa'
              ? 'Me interesa'
              : e.pasado
                ? 'Marcaste «Voy»'
                : 'Voy';
    const fecha = new Date(e.fecha.slice(0, 10) + 'T12:00:00');
    const mes = fecha.toLocaleDateString('es-UY', { month: 'short' }).replace('.', '');
    const cuando = e.pasado ? e.fecha.slice(0, 4) : e.hora.slice(0, 5);
    return `<a class="iv-profile-row" href="${ruta('evento', e.id_evento)}">
        <time class="iv-agenda-date" datetime="${seguro(e.fecha)}"><b>${fecha.getDate()}</b>${seguro(mes)}</time>
        <span><strong class="break-words">${seguro(e.titulo)}</strong>
            <small class="break-words">${seguro([cuando, ciudad].filter(Boolean).join(' · '))}</small>
            <small class="flex items-center gap-1 font-medium">${icono(Number(e.cancelado) ? 'cerrar' : e.asistencia ? 'check' : e.participacion === 'espera' ? 'reloj' : 'calendario', 'size-3.5')}${estado}</small>
        </span>${icono('flecha', 'size-4')}
    </a>`;
}

const filtrosAgenda = {
    proximos: ['Próximos', 'Todavía no tenés planes próximos.'],
    intereses: ['Me interesan', 'Acá aparecen los eventos que marcás con «Me interesa».'],
    pasados: ['Pasados', 'Todavía no hay planes pasados.'],
};

function agendaPerfil() {
    return `<section class="iv-profile-card scroll-mt-24" id="perfil-agenda">
        <header class="iv-profile-card-heading"><h2>${icono('calendario')} Mi agenda</h2></header>
        <div class="iv-agenda-filters" role="group" aria-label="Filtrar mi agenda">
            ${Object.entries(filtrosAgenda)
                .map(
                    ([clave, [nombre]]) =>
                        `<button type="button" aria-controls="planes-perfil" data-agenda="${clave}">${nombre}</button>`
                )
                .join('')}
        </div>
        <div id="planes-perfil" aria-live="polite"></div>
        <button class="iv-btn-light mt-2 w-full" type="button" aria-controls="planes-perfil" id="agenda-mas" hidden></button>
    </section>`;
}

function iniciarAgenda(planes) {
    const grupos = agruparAgenda(planes);
    const lista = document.getElementById('planes-perfil');
    const mas = document.getElementById('agenda-mas');
    const filtros = document.querySelectorAll('[data-agenda]');
    const guardado = history.state?.agenda;
    let clave = Object.hasOwn(grupos, guardado?.clave)
        ? guardado.clave
        : Object.keys(grupos).find((k) => grupos[k].length) || 'proximos';
    let todos = Boolean(guardado?.todos);

    function mostrar() {
        const filas = grupos[clave];
        for (const b of filtros) b.setAttribute('aria-pressed', String(b.dataset.agenda === clave));
        lista.innerHTML = filas.length
            ? (todos ? filas : filas.slice(0, 3)).map(filaAgenda).join('')
            : `<div class="pt-4 text-center text-sm"><p class="iv-muted mt-0">${filtrosAgenda[clave][1]}</p>
            <a class="iv-btn-light" href="${ruta('eventos')}">Explorar eventos</a></div>`;
        mas.hidden = filas.length <= 3;
        mas.setAttribute('aria-expanded', String(todos));
        mas.textContent = todos ? 'Ver menos' : `Ver todos (${filas.length})`;
    }
    function actualizar() {
        history.replaceState({ ...history.state, agenda: { clave, todos } }, '');
        mostrar();
    }
    for (const b of filtros)
        b.addEventListener('click', () => {
            if (clave === b.dataset.agenda) return;
            clave = b.dataset.agenda;
            todos = false;
            actualizar();
        });
    mas.addEventListener('click', () => {
        todos = !todos;
        actualizar();
        if (!todos) document.getElementById('perfil-agenda').scrollIntoView({ block: 'start' });
    });
    mostrar();
}

function creadosPerfil(p, eventos) {
    const crear = p.propio && ['Organizador', 'Administrador'].includes(p.rol);
    if (!crear && !eventos.length) return '';
    return `<section class="iv-profile-card">
        <header class="iv-profile-card-heading">
            <h2>${
                eventos.length
                    ? `<button class="iv-created-toggle" type="button" aria-controls="lista-creados" aria-expanded="false">
                Eventos creados (${eventos.length}) ${icono('flecha', 'size-4')}</button>`
                    : 'Eventos creados'
            }</h2>
            ${crear ? `<a class="iv-btn-light px-3 text-xs" href="${ruta('crear-evento')}">${icono('mas', 'size-4')} Crear</a>` : ''}
        </header>
        ${eventos.length ? '<div id="lista-creados" class="pt-2" hidden></div>' : '<p class="iv-muted my-0 text-sm">Todavía no creaste eventos.</p>'}
    </section>`;
}

function iniciarCreados(d) {
    const boton = document.querySelector('.iv-created-toggle');
    if (!boton) return;
    const lista = document.getElementById('lista-creados');
    function mostrar(abierto) {
        if (abierto && !lista.childElementCount) lista.innerHTML = cuadrilla(d.eventos);
        boton.setAttribute('aria-expanded', String(abierto));
        lista.hidden = !abierto;
    }
    mostrar(history.state?.creados ?? !d.perfil.propio);
    boton.addEventListener('click', () => {
        history.replaceState({ ...history.state, creados: lista.hidden }, '');
        mostrar(lista.hidden);
    });
}

function accesosPerfil() {
    const enlaces = [
        ['entradas', 'entrada', 'Mis entradas'],
        ['favoritos', 'corazon', 'Guardados'],
        ['comunidad', 'comunidad', 'Comunidad'],
    ];
    return `<section class="iv-profile-card">
        <header class="iv-profile-card-heading"><h2>${icono('brujula')} Mis accesos</h2></header>
        <div class="iv-profile-links">
            ${enlaces.map(([destino, simbolo, nombre]) => `<a href="${ruta(destino)}">${icono(simbolo, 'size-4')}${nombre}</a>`).join('')}
            <form method="post" action="${ruta('salir')}"><input type="hidden" name="csrf" value="${seguro(sesion.csrf)}">
                <button type="submit">${icono('volver', 'size-4')}Cerrar sesión</button>
            </form>
        </div>
    </section>`;
}

function interesesPerfil(p) {
    const intereses = (p.intereses || '')
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
    if (!p.propio && !intereses.length) return '';
    return `<section id="intereses" tabindex="-1" class="iv-profile-card scroll-mt-24">
        <header class="iv-profile-card-heading"><h2>${icono('corazon')} Gustos e intereses</h2>
            ${p.propio && intereses.length ? `<button id="perfil-intereses" class="iv-profile-edit" type="button" aria-label="Editar presentación e intereses" title="Editar presentación e intereses">${icono('lapiz')}</button>` : ''}
        </header>
        <div class="flex flex-wrap gap-2">${
            intereses
                .map(
                    (i) =>
                        `<span class="iv-profile-interest">${icono(iconoInteres(i), 'size-4')}<span class="min-w-0 break-words">${seguro(i)}</span></span>`
                )
                .join('') ||
            '<button type="button" class="iv-btn-light w-full" id="perfil-intereses">Elegir intereses</button>'
        }</div>
    </section>`;
}

// Mantener los gustos anteriores aunque ya no estén en el catálogo.
function opcionesIntereses(texto, categorias) {
    const opciones = new Map();
    function agregar(nombre, marcado) {
        nombre = nombre.trim();
        const clave = nombre.toLocaleLowerCase('es-UY');
        if (nombre && !opciones.has(clave)) opciones.set(clave, { nombre, marcado });
    }
    texto.split(',').forEach((i) => agregar(i, true));
    categorias.forEach((c) => agregar(c.nombre.replaceAll(',', ' '), false));
    return [...opciones.values()];
}

function editarIntereses(p) {
    const opciones = opcionesIntereses(p.intereses, sesion.categorias);
    modal(`<h2 class="iv-section-title">Presentación e intereses</h2>
        <form data-form="bio">
            <label class="iv-label">Sobre mí<textarea class="iv-input" name="bio" maxlength="300" rows="2">${seguro(p.bio)}</textarea></label>
            <fieldset class="mx-0 mt-4 min-w-0 border-0 p-0">
                <legend class="mb-2 p-0 text-sm font-semibold">Elegí tus intereses</legend>
                <div class="grid grid-cols-2 gap-2 max-[380px]:grid-cols-1">
                    ${opciones
                        .map(
                            ({ nombre, marcado }) => `<label class="iv-interest-option">
                        <input type="checkbox" value="${seguro(nombre)}" ${marcado ? 'checked' : ''}>
                        ${icono(iconoInteres(nombre), 'size-4 shrink-0')}<span class="min-w-0 break-words">${seguro(nombre)}</span>
                    </label>`
                        )
                        .join('')}
                </div>
            </fieldset>
            <input type="hidden" name="intereses">
            <div class="sticky bottom-0 mt-3 bg-white py-2 dark:bg-iv-surface">
                <p class="iv-muted mt-0 mb-2 text-xs" role="status"></p>
                <button type="submit" class="iv-btn w-full">Guardar presentación</button>
            </div>
        </form>`);
    const form = dialogo.querySelector('[data-form="bio"]');
    function sincronizar() {
        const elegidos = Array.from(form.querySelectorAll('input:checked'), (c) => c.value);
        const valor = elegidos.join(',');
        const excedido = [...valor].length > 500;
        form.elements.intereses.value = valor;
        form.querySelector('button').disabled = excedido;
        form.querySelector('[role="status"]').textContent = excedido
            ? 'Superaste los 500 caracteres. Quitá algún interés para guardar.'
            : elegidos.length === 1
              ? '1 interés seleccionado'
              : `${elegidos.length} intereses seleccionados`;
    }
    form.addEventListener('change', sincronizar);
    sincronizar();
    dialogo.scrollTop = 0;
}
