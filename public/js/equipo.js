'use strict';

const estadosEquipo = {
    activo: ['Activo', 'resuelto'],
    pendiente: ['Pendiente', 'abierto'],
    suspendido: ['Suspendido', 'descartado'],
};
const fechaEquipo = (fecha) => fecha.slice(0, 10).split('-').reverse().join('/');
function filtrarEquipo(lista, f) {
    const normalizar = (s) =>
        s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
    const busqueda = normalizar(f.nombre.trim());
    return lista.filter(
        (m) =>
            (!f.estado ||
                (f.estado === 'integrantes' ? m.estado !== 'pendiente' : m.estado === f.estado)) &&
            (!f.rol || m.rol === f.rol) &&
            normalizar(m.username).includes(busqueda)
    );
}
function tarjetaEquipo(m, permisos) {
    const [texto, tono] = estadosEquipo[m.estado];
    const pendiente = m.estado === 'pendiente',
        activo = m.estado === 'activo';
    const accion = (k, i, n) =>
        `<button type="button" data-equipo="${k}">${icono(i, 'size-4')} ${n}</button>`;
    const opciones = pendiente
        ? accion('cancelar', 'cerrar', 'Cancelar invitación')
        : accion('editar', 'lapiz', 'Rol y permisos') +
          accion('suspender', activo ? 'bloqueo' : 'check', activo ? 'Suspender' : 'Reactivar') +
          accion('quitar', 'cerrar', 'Quitar del equipo');
    const fecha = pendiente ? m.invitado : m.desde;
    const tipo = m.propietario
        ? 'escudo'
        : {
              Coorganizador: 'comunidad',
              'Control de acceso': 'camara',
              Promotor: 'entrada',
              Analista: 'grafico',
          }[m.rol];
    return `<article class="iv-panel iv-eq-card" data-persona="${Number(m.id_usuario)}">
        <div class="iv-eq-row">${avatar(m.username, m.avatar, 'size-14')}
            <div class="min-w-0 flex-1"><h3>${seguro(m.username)}</h3>
            <span class="iv-eq-role">${icono(tipo, 'size-4')} ${seguro(m.rol)}</span></div>
            ${m.propietario ? '' : `<details class="iv-eq-more"><summary aria-label="Opciones de ${seguro(m.username)}">•••</summary><div>${opciones}</div></details>`}
        </div>
        <div class="iv-eq-foot"><span class="iv-mod-status" data-tono="${tono}">${texto}</span>
            <small>${m.propietario ? 'Creó la publicación' : fecha ? (pendiente ? 'Invitación del ' : 'Desde el ') + fechaEquipo(fecha) : 'Sin fecha registrada'}</small></div>
        <details class="iv-eq-access"><summary>${m.propietario ? 'Acceso completo' : m.permisos.length + (m.permisos.length === 1 ? ' permiso' : ' permisos')} ${icono('flecha', 'size-4')}</summary>
            <ul>${m.permisos.map((p) => `<li>${seguro(permisos[p])}</li>`).join('')}${m.propietario ? '<li>Administrar el equipo y cancelar el evento</li>' : ''}</ul>
        </details></article>`;
}

function editorEquipo(panel, d, m, accion, enviar) {
    const nuevo = accion === 'invitar',
        formulario = nuevo || accion === 'editar';
    const [titulo, confirmar, descripcion] = {
        invitar: [
            'Invitar al equipo',
            'Enviar invitación',
            'La persona recibirá una invitación en iVento y podrá colaborar cuando la acepte.',
        ],
        editar: ['Rol y permisos', 'Guardar cambios', 'Los cambios se aplican solo a este evento.'],
        cancelar: [
            'Cancelar invitación',
            'Cancelar invitación',
            'La persona ya no podrá aceptar esta invitación.',
        ],
        quitar: [
            'Quitar del equipo',
            'Quitar',
            'Perderá el acceso de colaboración. Para volver a integrar el equipo necesitará otra invitación.',
        ],
        suspender:
            m?.estado === 'activo'
                ? ['Suspender acceso', 'Suspender', 'Se desactivarán sus permisos hasta que lo reactives.']
                : ['Reactivar acceso', 'Reactivar', 'Recuperará los permisos que tiene asignados.'],
    }[accion];
    const rol = m?.rol || 'Control de acceso';
    panel.innerHTML = `<header><h2 id="titulo-editor-equipo">${titulo}</h2>
        <button class="iv-icon" type="button" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></header>
        <form class="iv-review-body iv-eq-form">
            <div class="iv-review-preview"><strong>${seguro(d.evento.titulo)}</strong>${m ? `<div class="iv-eq-row">${avatar(m.username, m.avatar, 'size-10')} ${seguro(m.username)}</div>` : ''}
            <p>${descripcion}</p></div>
            ${nuevo ? `<label class="iv-label">Correo de la cuenta<input name="email" type="email" class="iv-input" placeholder="nombre@correo.com" maxlength="255" required></label>` : ''}
            ${
                formulario
                    ? `<label class="iv-label">Rol en el evento<select class="iv-input" name="rol">
                ${Object.keys(d.roles)
                    .map((r) => `<option ${r === rol ? 'selected' : ''}>${seguro(r)}</option>`)
                    .join('')}</select></label>
                <fieldset><legend>Permisos</legend>
                ${Object.entries(d.opciones)
                    .map(
                        ([k, t]) =>
                            `<label>${seguro(t)}<input type="checkbox" role="switch" name="permisos" value="${k}"></label>`
                    )
                    .join('')}</fieldset>
                <p class="iv-muted">Solo el organizador y Administración pueden gestionar el equipo o cancelar el evento.</p>`
                    : ''
            }
            <p role="alert" hidden class="text-red-700 dark:text-red-300"></p>
            <div class="iv-eq-save"><button type="button" class="iv-btn-light" data-cerrar>Volver</button>
            <button class="iv-btn flex-1" type="submit">${confirmar}</button></div>
        </form>`;
    for (const b of panel.querySelectorAll('[data-cerrar]')) b.onclick = () => panel.close();
    const form = panel.querySelector('form'),
        error = form.querySelector('[role=alert]'),
        boton = form.querySelector('[type=submit]');
    if (formulario) {
        function marcar(lista) {
            for (const input of form.querySelectorAll('[name=permisos]'))
                input.checked = lista.includes(input.value);
        }
        marcar(m?.permisos || d.roles[rol]);
        form.elements.rol.onchange = () => marcar(d.roles[form.elements.rol.value]);
    }
    form.onsubmit = async (ev) => {
        ev.preventDefault();
        if (boton.disabled) return;
        const campos = new FormData(form);
        const cuerpo = nuevo ? { email: campos.get('email') } : { usuario: Number(m.id_usuario) };
        if (formulario)
            Object.assign(cuerpo, { rol: campos.get('rol'), permisos: campos.getAll('permisos') });
        if (accion === 'suspender') cuerpo.suspender = m.estado === 'activo';
        const destino = {
            invitar: 'colaborador',
            editar: 'permisos-colaborador',
            suspender: 'suspender-colaborador',
            cancelar: 'cancelar-invitacion',
            quitar: 'quitar-colaborador',
        };
        boton.disabled = true;
        try {
            await enviar(destino[accion], cuerpo);
            panel.close();
        } catch (err) {
            error.hidden = false;
            error.textContent = err.message;
            error.scrollIntoView({ block: 'center' });
        } finally {
            boton.disabled = false;
        }
    };
    panel.showModal();
    panel.scrollTop = 0;
}

async function gestionEquipo() {
    const id = parametros.get('id');
    let datos = await api('colaboradores', id);
    const e = datos.evento;
    contenido.innerHTML = `<header class="iv-mod-heading">
        <a data-volver class="iv-icon" href="${ruta('publicaciones')}" aria-label="Volver a Mis publicaciones">${icono('volver')}</a>
        <div class="min-w-0 flex-1"><h1>Gestión de colaboradores</h1><p class="iv-muted">Roles y permisos de este evento</p></div>
        <button class="iv-btn" id="invitar-equipo">${icono('mas')} Invitar al equipo</button></header>
        <section class="iv-panel iv-gate-event"><div><div class="iv-gate-cover">${portada(e)}</div><div>
            <h2>${seguro(e.titulo)}</h2>
            <p>${icono('calendario', 'size-4')} ${fechaEquipo(e.fecha)} · ${seguro(e.hora.slice(0, 5))}</p>
            <p>${icono('pin', 'size-4')} ${seguro([e.nombre_lugar, e.ciudad].filter(Boolean).join(' · '))}</p>
        </div></div><a class="iv-btn-light shrink-0" href="${ruta('evento', id)}">Ver evento ${icono('flecha', 'size-4')}</a></section>
        <div class="iv-mod-counts" id="totales-equipo"></div>
        <form class="iv-panel" id="buscar-equipo">
            <label class="iv-label">Buscar integrante<input name="nombre" class="iv-input" type="search" placeholder="Nombre de usuario"></label>
            <button type="button" class="iv-btn-light md:hidden" id="filtrar-equipo" aria-expanded="false" aria-controls="filtros-equipo">${icono('ajustes', 'size-4')} Filtros</button>
            <div id="filtros-equipo">
                <label class="iv-label">Rol<select name="rol" class="iv-input"><option value="">Todos</option>
                    ${['Organizador', ...Object.keys(datos.roles)].map((r) => `<option>${seguro(r)}</option>`).join('')}</select></label>
                <label class="iv-label">Estado<select name="estado" class="iv-input"><option value="">Todos</option>
                    <option value="integrantes">Integrantes</option>
                    ${Object.entries(estadosEquipo)
                        .map(([k, [n]]) => `<option value="${k}">${n}</option>`)
                        .join('')}</select></label>
            </div>
        </form>
        <div class="iv-cp-results"><h2 aria-live="polite" id="resultado-equipo"></h2><button class="iv-btn-light" id="limpiar-equipo">Limpiar filtros</button></div>
        <div id="miembros-equipo"></div>
        <details class="iv-panel iv-eq-history"><summary>${icono('reloj')}Actividad reciente ${icono('flecha', 'size-4 ml-auto')}</summary><div id="movimientos-equipo"></div></details>`;
    const el = (id) => document.getElementById(id);
    const anterior = document.referrer ? new URL(document.referrer) : null;
    if (
        anterior?.origin === location.origin &&
        anterior.searchParams.get('ruta') === 'evento' &&
        anterior.searchParams.get('id') === id
    ) {
        const volver = contenido.querySelector('[data-volver]');
        volver.href = ruta('evento', id);
        volver.setAttribute('aria-label', 'Volver al evento');
    } else if (typeof prepararRetorno === 'function') prepararRetorno();
    const form = el('buscar-equipo'),
        panel = el('editor-equipo'),
        lista = el('miembros-equipo');
    const filtros = el('filtrar-equipo'),
        totales = el('totales-equipo');
    const limpiar = el('limpiar-equipo');
    function filtrar() {
        const f = Object.fromEntries(new FormData(form));
        const resultado = filtrarEquipo(datos.miembros, f);
        el('resultado-equipo').textContent =
            resultado.length === 1 ? '1 persona' : resultado.length + ' personas';
        limpiar.disabled = !Object.values(f).some(Boolean);
        const n = [f.rol, f.estado].filter(Boolean).length;
        filtros.lastChild.textContent = n ? ' Filtros (' + n + ')' : ' Filtros';
        for (const b of totales.querySelectorAll('button'))
            b.setAttribute('aria-pressed', String(f.estado === b.dataset.estado));
        lista.innerHTML =
            resultado.map((m) => tarjetaEquipo(m, datos.opciones)).join('') ||
            `<p class="iv-panel col-span-full text-center">No hay coincidencias. Probá con otros filtros.</p>`;
    }
    function dibujar() {
        const grupos = [
            ['integrantes', 'Integrantes', 'comunidad', 'revisando'],
            ['activo', 'Activos', 'check', 'resuelto'],
            ['pendiente', 'Pendientes', 'correo', 'abierto'],
            ['suspendido', 'Suspendidos', 'bloqueo', 'descartado'],
        ];
        totales.innerHTML = grupos
            .map(([k, n, i, t]) => {
                const cantidad = datos.miembros.filter((m) =>
                    k === 'integrantes' ? m.estado !== 'pendiente' : m.estado === k
                ).length;
                return `<button data-estado="${k}" data-tono="${t}"><span>${icono(i)}</span><strong>${cantidad}</strong><small>${n}</small></button>`;
            })
            .join('');
        el('movimientos-equipo').innerHTML =
            datos.actividad
                .map((a) => {
                    const texto =
                        a.accion === 'entrada'
                            ? 'validó ' + a.cantidad + (Number(a.cantidad) === 1 ? ' entrada' : ' entradas')
                            : a.detalle;
                    return `<div><span><strong>${seguro(a.username || 'Cuenta eliminada')}</strong> ${seguro(texto)}</span>
                <small>${fechaEquipo(a.fecha)} · ${a.fecha.slice(11, 16)}</small></div>`;
                })
                .join('') || '<p class="iv-muted">Acá verás las próximas acciones del equipo.</p>';
        filtrar();
    }
    async function enviar(accion, cuerpo) {
        datos = await api(accion, id, cuerpo);
        if (accion === 'colaborador') form.reset();
        dibujar();
        aviso(accion === 'colaborador' ? 'Invitación enviada en iVento.' : 'Equipo actualizado.');
    }
    el('invitar-equipo').onclick = () => editorEquipo(panel, datos, null, 'invitar', enviar);
    form.onsubmit = (ev) => ev.preventDefault();
    form.oninput = filtrar;
    filtros.onclick = () =>
        filtros.setAttribute('aria-expanded', String(filtros.getAttribute('aria-expanded') !== 'true'));
    limpiar.onclick = () => {
        form.reset();
        filtrar();
    };
    totales.onclick = (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const campo = form.elements.estado;
        campo.value = campo.value === b.dataset.estado ? '' : b.dataset.estado;
        filtrar();
    };
    document.addEventListener('click', (ev) => {
        const boton = ev.target.closest('[data-equipo]');
        for (const menu of lista.querySelectorAll('.iv-eq-more[open]')) {
            if (boton || !menu.contains(ev.target)) menu.open = false;
        }
        if (!boton) return;
        const usuario = Number(boton.closest('article').dataset.persona);
        const m = datos.miembros.find((x) => Number(x.id_usuario) === usuario);
        editorEquipo(panel, datos, m, boton.dataset.equipo, enviar);
    });
    dibujar();
}
