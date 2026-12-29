'use strict';

const estadosReporte = {
    abierto: ['Abiertos', 'Abierto', 'aviso'],
    revisando: ['En revisión', 'En revisión', 'reloj'],
    resuelto: ['Resueltos', 'Resuelto', 'check'],
    descartado: ['Descartados', 'Descartado', 'cerrar'],
};
const tiposReporte = {
    evento: ['Evento', 'calendario'],
    usuario: ['Perfil', 'persona'],
    comentario: ['Comentario', 'comentario'],
    foto: ['Foto', 'foto'],
};
function fechaReporte(instante) {
    return new Date(Number(instante) * 1000).toLocaleString('es-UY', {
        timeZone: 'America/Montevideo',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
function insigniaReporte(estado) {
    const [, texto, simbolo] = estadosReporte[estado];
    return `<span class="iv-mod-status" data-tono="${estado}">${icono(simbolo, 'size-3.5')}${texto}</span>`;
}
function tarjetaReporte(r) {
    const [tipo, simbolo] = tiposReporte[r.tipo];
    return `<article class="iv-mod-item">
        <div class="iv-mod-type" data-tipo="${r.tipo}">${icono(simbolo, 'size-5')}</div>
        <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2 text-sm font-semibold">${tipo} <span class="iv-muted font-normal">#${r.id}</span> ${insigniaReporte(r.estado)}</div>
            <h3>${seguro(r.referencia || 'Contenido no disponible')}</h3>
            <p class="line-clamp-2">${seguro(r.motivo)}</p>
            <div class="iv-mod-meta">${icono('persona', 'size-4 shrink-0')}<span class="truncate">${seguro(r.username)}</span> · <time>${fechaReporte(r.instante)}</time></div>
        </div>
        <button class="iv-btn-light" data-revisar="${r.id}" aria-label="Revisar ${tipo.toLowerCase()} #${r.id}">Revisar ${icono('flecha', 'size-4')}</button>
    </article>`;
}
function resumenReportes(d, f) {
    const activo = f.pendientes ? 'pendientes' : f.estado || '';
    const hayFiltros = Boolean(activo || f.tipo || f.desde || f.hasta);
    const estadisticas = Object.entries(estadosReporte)
        .map(
            ([clave, [nombre, , simbolo]]) => `
        <button type="button" data-estado="${clave}" data-tono="${clave}" aria-pressed="${activo === clave}">
            <span>${icono(simbolo)}</span><strong>${d.totales[clave]}</strong><small>${nombre}</small>
        </button>`
        )
        .join('');
    const tipos = Object.entries(tiposReporte)
        .map(([k, [nombre]]) => `<option value="${k}" ${f.tipo === k ? 'selected' : ''}>${nombre}</option>`)
        .join('');
    const paginacion =
        d.paginas > 1
            ? `<nav class="iv-mod-pages" aria-label="Páginas de reportes">
        <button class="iv-icon" data-pagina-mod="${d.pagina - 1}" aria-label="Página anterior" ${d.pagina === 1 ? 'disabled' : ''}>${icono('flecha', 'size-5 rotate-180')}</button>
        Página ${d.pagina} de ${d.paginas}
        <button class="iv-icon" data-pagina-mod="${d.pagina + 1}" aria-label="Página siguiente" ${d.pagina === d.paginas ? 'disabled' : ''}>${icono('flecha')}</button></nav>`
            : '';
    return `<header class="iv-mod-heading">
        <a class="iv-icon" data-volver href="${ruta('admin')}" aria-label="Volver a Administración">${icono('volver')}</a>
        <div><h1>Moderación</h1><p class="iv-muted">Revisá los reportes de la comunidad y registrá tus decisiones.</p></div>
    </header>
    <div class="iv-mod-counts" role="group" aria-label="Filtrar por estado">${estadisticas}</div>
    <div class="iv-mod-tools">
        <div class="iv-mod-tabs">
            <button data-estado="" aria-pressed="${!activo}" aria-label="Ver todos los reportes">Todos</button>
            <button data-estado="pendientes" aria-pressed="${activo === 'pendientes'}">Sin resolver</button>
        </div>
        <button class="iv-btn-light" id="abrir-filtros-mod" aria-controls="filtros-mod" aria-expanded="${Boolean(f.tipo || f.desde || f.hasta)}">${icono('ajustes', 'size-4')} Filtros</button>
    </div>
    <form id="filtros-mod" class="iv-mod-filters" ${f.tipo || f.desde || f.hasta ? '' : 'hidden'}>
        <label class="iv-label">Contenido<select class="iv-input" name="tipo"><option value="">Todos los tipos</option>${tipos}</select></label>
        <label class="iv-label">Desde<input class="iv-input" type="date" name="desde" value="${seguro(f.desde)}"></label>
        <label class="iv-label">Hasta<input class="iv-input" type="date" name="hasta" value="${seguro(f.hasta)}"></label>
        <button class="iv-btn" type="submit">Aplicar</button>
    </form>
    <div class="iv-mod-total"><h2 tabindex="-1" id="total-reportes" aria-live="polite">${d.total} ${d.total === 1 ? 'reporte' : 'reportes'}${activo ? ' · ' + (activo === 'pendientes' ? 'Sin resolver' : estadosReporte[activo][0]) : ''}</h2>
        ${hayFiltros ? '<button class="iv-sec-link min-h-11" data-limpiar-mod>Limpiar filtros</button>' : ''}</div>
    <div class="iv-mod-list">${
        d.reportes.map(tarjetaReporte).join('') ||
        `
        <div class="iv-empty iv-empty-bruno"><img src="public/img/bruno.webp" width="120" height="120" alt="Bruno">
        <div><p class="iv-empty-title">${hayFiltros ? 'No hay reportes con estos filtros' : '¡Todo al día!'}</p>
        <p>${hayFiltros ? 'Probá con otro estado, tipo de contenido o fecha.' : 'Cuando alguien reporte contenido, vas a poder revisarlo acá.'}</p></div></div>`
    }</div>${paginacion}`;
}

function vistaReporte(r, v) {
    if (!v)
        return '<p class="iv-muted">Este contenido ya no está disponible. Podés registrar la revisión igualmente.</p>';
    const perfil = r.tipo === 'usuario';
    const imagen =
        r.tipo === 'foto'
            ? ruta('api', r.id) + '&accion=foto-reporte'
            : /^public\/img\/[\w./-]+$/i.test(v.imagen || '') && !v.imagen.includes('..')
              ? v.imagen
              : '';
    const enlace = perfil
        ? ruta('usuario', r.destino)
        : ruta('evento', v.id_evento) + (r.tipo === 'comentario' ? '#comentario-' + r.destino : '');
    return `<div class="iv-review-preview">
        ${imagen ? `<img class="${perfil ? 'iv-mod-avatar' : ''}" src="${seguro(imagen)}" alt="${perfil ? 'Foto del perfil' : 'Imagen del contenido reportado'}">` : ''}
        <strong>${seguro(v.titulo)}</strong>
        ${v.autor ? `<small>Por ${seguro(v.autor)}${v.fecha ? ' · ' + fechaBonita(v.fecha) + ' · ' + seguro(v.hora.slice(0, 5)) : ''}</small>` : ''}
        ${v.texto ? `<p class="whitespace-pre-line">${seguro(v.texto)}</p>` : ''}
        ${v.estado ? `<small>Estado del evento · ${seguro(v.estado)}</small>` : ''}
        ${Number(v.visible) === 0 ? '<small>Contenido oculto</small>' : ''}
        <a class="iv-sec-link min-h-11" href="${enlace}" target="_blank" rel="noopener noreferrer">Ver ${perfil ? 'perfil' : 'evento'} en otra pestaña ${icono('flecha', 'size-4')}</a>
    </div>`;
}

function panelRevision({ reporte: r, vista: v, historial }) {
    const ocultable = v && (r.tipo === 'evento' ? v.estado === 'Aprobado' : Number(v.visible) === 1);
    const estados = Object.entries(estadosReporte)
        .map(
            ([k, [, nombre]]) =>
                `<option value="${k}" ${r.estado === k ? 'selected' : ''}>${nombre}</option>`
        )
        .join('');
    const cambios = historial
        .map(
            (h) => `<li>
        <strong>${seguro(h.administrador)}</strong><small>${fechaReporte(h.instante)}</small>
        <div>${estadosReporte[h.anterior][1]} → ${estadosReporte[h.estado][1]}${Number(h.ocultado) ? ' · Contenido ocultado' : ''}</div>
        <p class="whitespace-pre-line">${seguro(h.motivo)}</p></li>`
        )
        .join('');
    return `<header><h2 id="titulo-revision">${tiposReporte[r.tipo][0]} · Reporte #${r.id}</h2>
        <button class="iv-icon" aria-label="Cerrar revisión" data-cerrar-mod>${icono('cerrar')}</button></header>
        <div class="iv-review-body">
            <div class="flex flex-wrap items-center gap-2">${insigniaReporte(r.estado)}<small>${fechaReporte(r.instante)}</small></div>
            <h3>Reportado por ${seguro(r.username)}</h3>
            <p class="whitespace-pre-line">${seguro(r.motivo)}</p>
            <h3>Vista previa</h3>${vistaReporte(r, v)}
            <details class="iv-review-history"><summary>${icono('reloj', 'size-4')} Historial de revisiones (${historial.length}) ${icono('flecha', 'size-4 ml-auto')}</summary>
                ${cambios ? `<ol>${cambios}</ol>` : '<p class="iv-muted">Todavía no hay revisiones registradas.</p>'}
            </details>
            <form id="form-revision" class="grid gap-4">
                <label class="iv-label">Estado del reporte<select name="estado" class="iv-input">${estados}</select></label>
                <label class="iv-label">Motivo de la decisión<textarea class="iv-input" required name="motivo" maxlength="500" rows="3" placeholder="Explicá qué revisaste y por qué elegiste ese estado."></textarea>
                    <small>Solo visible para administración.</small></label>
                ${
                    ocultable
                        ? `<label class="iv-review-hide"><input type="checkbox" name="ocultar">
                    <span>${r.tipo === 'evento' ? 'Retirar el evento y pasarlo a pendiente' : 'Ocultar ' + (r.tipo === 'foto' ? 'la foto' : 'el comentario')}</span></label>`
                        : ''
                }
                <p id="error-revision" role="alert" class="iv-feedback iv-feedback-error" hidden></p>
                <button class="iv-btn" type="submit">Guardar revisión</button>
            </form>
        </div>`;
}

async function moderacion() {
    const panel = document.getElementById('revision');
    const filtros = {};
    for (const clave of ['tipo', 'desde', 'hasta', 'estado', 'pendientes', 'pagina']) {
        const valor = parametros.get(clave);
        if (valor) filtros[clave] = valor;
    }
    if (filtros.pendientes !== '1' || filtros.estado) delete filtros.pendientes;
    let peticion = 0,
        apertura = 0,
        guardando = false;

    async function cargar(foco = '') {
        const turno = ++peticion;
        contenido.setAttribute('aria-busy', 'true');
        try {
            const d = await api('reportes', '', undefined, filtros);
            if (turno !== peticion) return;
            if (d.pagina > 1) filtros.pagina = d.pagina;
            else delete filtros.pagina;
            contenido.innerHTML = resumenReportes(d, filtros);
            const url = new URLSearchParams({ ruta: 'moderacion', ...filtros });
            history.replaceState(null, '', '?' + url);
            if (typeof prepararRetorno === 'function') prepararRetorno();
            if (foco) {
                const destino = contenido.querySelector(foco) || document.getElementById('total-reportes');
                destino.focus({ preventScroll: true });
                if (foco === '#total-reportes') destino.scrollIntoView({ block: 'nearest' });
            }
        } catch (error) {
            if (turno === peticion)
                contenido.innerHTML = `<div class="iv-panel"><p role="alert">${seguro(error.message)}</p>
                <button class="iv-btn" data-limpiar-mod>Volver a cargar todos los reportes</button></div>`;
        } finally {
            if (turno === peticion) contenido.removeAttribute('aria-busy');
        }
    }
    contenido.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-revisar')) return abrir(b.dataset.revisar);
        if (b.id === 'abrir-filtros-mod') {
            const form = document.getElementById('filtros-mod');
            form.hidden = !form.hidden;
            b.setAttribute('aria-expanded', String(!form.hidden));
            return;
        }
        if (b.hasAttribute('data-estado')) {
            const estado = b.dataset.estado;
            delete filtros.estado;
            delete filtros.pendientes;
            delete filtros.pagina;
            if (b.getAttribute('aria-pressed') !== 'true') {
                if (estado === 'pendientes') filtros.pendientes = '1';
                else if (estado) filtros.estado = estado;
            }
            cargar(`[data-estado="${estado}"]`);
        } else if (b.hasAttribute('data-limpiar-mod')) {
            for (const clave of Object.keys(filtros)) delete filtros[clave];
            cargar('[data-estado=""]');
        } else if (b.hasAttribute('data-pagina-mod')) {
            filtros.pagina = b.dataset.paginaMod;
            cargar('#total-reportes');
        }
    });
    contenido.addEventListener('submit', (ev) => {
        if (ev.target.id !== 'filtros-mod') return;
        ev.preventDefault();
        const { desde, hasta } = ev.target.elements;
        if (desde.value && hasta.value && desde.value > hasta.value) {
            aviso('La fecha final debe ser igual o posterior a la inicial.');
            hasta.focus();
            return;
        }
        for (const [k, v] of new FormData(ev.target)) {
            if (v) filtros[k] = v;
            else delete filtros[k];
        }
        delete filtros.pagina;
        cargar('#abrir-filtros-mod');
    });

    panel.addEventListener('cancel', (ev) => {
        if (guardando) ev.preventDefault();
    });
    panel.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-cerrar-mod]') && !guardando) panel.close();
    });
    panel.addEventListener(
        'error',
        (ev) => {
            if (ev.target.tagName === 'IMG') ev.target.replaceWith('Imagen no disponible.');
        },
        true
    );

    async function abrir(id) {
        const turno = ++apertura;
        panel.innerHTML = `<header><h2 id="titulo-revision">Reporte #${id}</h2><button class="iv-icon" aria-label="Cerrar revisión" data-cerrar-mod>${icono('cerrar')}</button></header>
            <p class="iv-review-body" role="status">Cargando revisión…</p>`;
        panel.showModal();
        let datos;
        try {
            datos = await api('reporte', id);
        } catch (error) {
            if (turno === apertura) panel.querySelector('[role=status]').textContent = error.message;
            return;
        }
        if (!panel.open || turno !== apertura) return;
        panel.innerHTML = panelRevision(datos);
        panel.scrollTop = 0;
        const cerrar = panel.querySelector('[data-cerrar-mod]');
        cerrar.focus({ preventScroll: true });
        const form = panel.querySelector('form');
        const { estado, ocultar, motivo } = form.elements;
        const error = panel.querySelector('#error-revision');
        const guardar = form.querySelector('button');
        function actualizarEstado() {
            if (!ocultar) return;
            ocultar.disabled = estado.value === 'descartado';
            if (ocultar.disabled) ocultar.checked = false;
            ocultar.closest('label').hidden = ocultar.disabled;
        }
        actualizarEstado();
        estado.addEventListener('change', actualizarEstado);
        form.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            if (guardando) return;
            error.hidden = true;
            if (!motivo.value.trim()) {
                error.textContent = 'Escribí el motivo de tu decisión.';
                error.hidden = false;
                motivo.focus();
                return;
            }
            const retirar = Boolean(ocultar?.checked);
            if (retirar) {
                const evento = datos.reporte.tipo === 'evento';
                dialogo.returnValue = '';
                modal(`<h2 class="iv-section-title">${evento ? '¿Retirar el evento?' : '¿Ocultar este contenido?'}</h2>
                    <p class="iv-muted">${evento ? 'El evento dejará de estar publicado y volverá a quedar pendiente de aprobación.' : 'El contenido dejará de verse en el evento.'} La decisión quedará registrada.</p>
                    <form method="dialog" class="flex flex-wrap gap-2"><button class="iv-btn-light flex-1" value="cancelar" autofocus>Cancelar</button>
                    <button class="iv-btn flex-1" value="confirmar">${evento ? 'Retirar evento' : 'Ocultar'}</button></form>`);
                await new Promise((resolve) => dialogo.addEventListener('close', resolve, { once: true }));
                if (dialogo.returnValue !== 'confirmar') return;
            }
            guardando = true;
            guardar.disabled = cerrar.disabled = true;
            guardar.textContent = 'Guardando…';
            try {
                await api('moderar', id, {
                    estado: estado.value,
                    motivo: motivo.value.trim(),
                    ocultar: retirar,
                    confirmar: retirar,
                    revision: Number(datos.historial[0]?.id || 0),
                });
                panel.close();
                aviso('Revisión guardada en el historial.');
                await cargar(`[data-revisar="${id}"]`);
            } catch (e) {
                error.textContent = e.message;
                error.hidden = false;
                guardar.disabled = cerrar.disabled = false;
                guardar.textContent = 'Guardar revisión';
            } finally {
                guardando = false;
            }
        });
    }
    await cargar();
}
