'use strict';

const monedaCupon = (n) =>
    '$ ' +
    Number(n).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    ' UYU';
const fechaCupon = (fecha) =>
    fecha
        ? fecha.slice(0, 10).split('-').reverse().join('/') + ' · ' + fecha.slice(11, 16)
        : 'Sin vencimiento';
const tonosCupon = { Activo: 'resuelto', Pausado: 'revisando', Agotado: 'abierto', Vencido: 'descartado' };
function generarCodigoCupon(cupones) {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let codigo;
    do {
        codigo = Array.from(
            crypto.getRandomValues(new Uint8Array(8)),
            (n) => letras[n % letras.length]
        ).join('');
    } while (cupones.some((c) => c.codigo === codigo));
    return codigo;
}
function precioCupon(precio, porcentaje) {
    return Math.round((Math.round(100 * Number(precio)) * (100 - porcentaje)) / 100) / 100;
}
function filtrarCupones(lista, f) {
    const q = f.codigo.trim().toUpperCase();
    return lista.filter(
        (c) =>
            c.codigo.includes(q) &&
            (!f.estado || (f.estado === 'Usados' ? Number(c.usos) > 0 : c.estado === f.estado)) &&
            (!f.descuento || Number(c.descuento) === Number(f.descuento)) &&
            (!f.vence || c.vence?.slice(0, 10) === f.vence)
    );
}
function caraCupon(c) {
    return `<div class="iv-cp-face">
        <strong>${Number(c.descuento)}<span>%</span></strong>
        <div><span class="iv-mod-status" data-tono="${tonosCupon[c.estado]}">${seguro(c.estado)}</span>
        <h3>${seguro(c.codigo || 'TU CÓDIGO')}</h3></div></div>`;
}
function tarjetaCupon(c) {
    const usos = Number(c.usos);
    const boton = (accion, icon, texto) =>
        `<button class="iv-btn-light" data-cp="${accion}">${icono(icon, 'size-4')}${texto}</button>`;
    return `<article class="iv-cp-ticket" data-cupon="${Number(c.id)}" data-estado="${c.estado}" aria-label="Cupón ${seguro(c.codigo)}">
        ${caraCupon(c)}
        <div class="iv-cp-info">
            <div class="flex items-center justify-between gap-2"><strong>${usos} ${usos === 1 ? 'uso' : 'usos'}${c.max_usos ? ' de ' + Number(c.max_usos) : ' · Sin límite'}</strong>
            ${c.max_usos ? `<span>${Number(c.utilizacion).toLocaleString('es-UY')}%</span>` : ''}</div>
            ${c.max_usos ? `<progress aria-label="Usos de ${seguro(c.codigo)}" max="${Number(c.max_usos)}" value="${usos}"></progress>` : ''}
            <p>${icono('calendario', 'size-4')}${c.vence ? (c.estado === 'Vencido' ? 'Venció el ' : 'Vence el ') : ''}${fechaCupon(c.vence)}</p>
            ${usos ? `<p>${icono('entrada', 'size-4')}${Number(c.registrados) ? 'Ahorro registrado · ' + monedaCupon(c.ahorro) : 'Sin importe histórico'}</p>` : ''}
        </div>
        <div class="iv-cp-actions">
            ${boton('copiar', 'copiar', 'Copiar')}${boton('editar', 'lapiz', 'Editar')}${boton('duplicar', 'mas', 'Duplicar')}
            ${['Activo', 'Pausado'].includes(c.estado) ? boton('pausa', c.pausado ? 'check' : 'bloqueo', c.pausado ? 'Reactivar' : 'Pausar') : ''}
        </div></article>`;
}
function formularioCupon(lista, c, duplicar) {
    const editar = c && !duplicar;
    return `<header><h2 id="titulo-cupon">${editar ? 'Editar' : duplicar ? 'Duplicar' : 'Crear'} cupón</h2>
        <button class="iv-icon" type="button" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button></header>
        <form class="iv-review-body iv-cp-form">
            <div class="iv-cp-ticket" id="vista-cupon"></div>
            <div><label class="iv-label" for="codigo-nuevo">Código del cupón</label>
                <div class="mt-2 flex gap-2"><input id="codigo-nuevo" class="iv-input min-w-0 uppercase" name="codigo" maxlength="30" minlength="2" pattern="[a-zA-Z0-9_\\-]{2,30}" title="Letras sin tildes, números, guiones y guiones bajos" autocomplete="off" placeholder="Ej. VERANO25" required value="${seguro(duplicar ? generarCodigoCupon(lista) : c?.codigo || '')}">
                <button type="button" class="iv-btn-light shrink-0 whitespace-nowrap" data-generar>Generar</button></div></div>
            <div><label class="iv-label">Descuento (%)<input class="iv-input" name="descuento" type="number" inputmode="numeric" min="1" max="100" required value="${Number(c?.descuento || 10)}"></label>
                <div class="mt-2 grid grid-cols-4 gap-2">${[10, 25, 50, 100].map((n) => `<button class="iv-btn-light" type="button" data-pct="${n}">${n}%</button>`).join('')}</div></div>
            <label class="iv-label">Máximo de usos (opcional)<input class="iv-input" name="max_usos" type="number" inputmode="numeric" min="${editar ? Math.max(1, c.usos) : 1}" max="2147483647" placeholder="Sin límite" value="${c?.max_usos || ''}"></label>
            <label class="iv-label">Vencimiento (opcional) · Hora de Uruguay<input class="iv-input" type="datetime-local" name="vence" value="${duplicar && c.estado === 'Vencido' ? '' : c?.vence?.slice(0, 16).replace(' ', 'T') || ''}"></label>
            <p class="iv-muted">${editar ? 'Se conservan el historial y los importes anteriores.' + (c.pausado ? ' Seguirá pausado.' : '') : duplicar ? 'Se creará un cupón activo con un código nuevo y cero usos.' : 'Podés dejar el límite y el vencimiento en blanco.'}</p>
            <p role="alert" class="hidden iv-cp-error"></p>
            <div class="iv-cp-save"><button class="iv-btn-light" data-cerrar type="button">Cancelar</button>
            <button class="iv-btn flex-1" type="submit">${editar ? 'Guardar cambios' : 'Crear cupón'}</button></div>
        </form>`;
}
function prepararEditorCupon(panel, e, lista, c, duplicar, guardar) {
    panel.innerHTML = formularioCupon(lista, c, duplicar);
    const form = panel.querySelector('form'),
        campos = form.elements;
    const error = form.querySelector('[role=alert]'),
        boton = form.querySelector('[type=submit]');
    const editar = c && !duplicar;
    function actualizar() {
        const n = Number(campos.descuento.value);
        const valido = n >= 1 && n <= 100 && Number.isInteger(n);
        const final = precioCupon(e.precio_uyu, n);
        const estado =
            editar && campos.max_usos.value && Number(campos.max_usos.value) <= c.usos
                ? 'Agotado'
                : editar && c.pausado
                  ? 'Pausado'
                  : 'Activo';
        form.querySelector('#vista-cupon').innerHTML =
            caraCupon({
                codigo: campos.codigo.value.trim().toUpperCase(),
                descuento: valido ? n : 0,
                estado,
            }) +
            `<div class="iv-cp-price" aria-live="polite">${valido ? `<span>${e.precio_uyu > 0 ? 'De ' + monedaCupon(e.precio_uyu) : 'Evento gratuito'}</span><strong>${final ? monedaCupon(final) : 'Gratis'}</strong>` : 'Elegí un porcentaje válido.'}</div>`;
        for (const b of form.querySelectorAll('[data-pct]'))
            b.setAttribute('aria-pressed', String(Number(b.dataset.pct) === n));
        error.hidden = true;
    }
    for (const b of panel.querySelectorAll('[data-cerrar]')) b.onclick = () => panel.close();
    for (const b of form.querySelectorAll('[data-pct]'))
        b.onclick = () => {
            campos.descuento.value = b.dataset.pct;
            actualizar();
        };
    form.querySelector('[data-generar]').onclick = () => {
        campos.codigo.value = generarCodigoCupon(lista);
        actualizar();
    };
    form.oninput = actualizar;
    form.onsubmit = async (ev) => {
        ev.preventDefault();
        if (boton.disabled) return;
        const datos = Object.fromEntries(new FormData(form));
        datos.codigo = datos.codigo.trim().toUpperCase();
        if (editar) datos.id_cupon = c.id;
        boton.disabled = true;
        try {
            await guardar(
                editar ? 'editar-cupon' : 'cupon',
                datos,
                editar ? 'Cambios guardados.' : 'Cupón creado.'
            );
            panel.close();
        } catch (err) {
            error.textContent = err.message;
            error.classList.remove('hidden');
            error.hidden = false;
            error.scrollIntoView({ block: 'nearest' });
        } finally {
            boton.disabled = false;
        }
    };
    actualizar();
    panel.showModal();
    panel.scrollTop = 0;
}
async function panelCupones() {
    const id = parametros.get('id');
    const d = await api('cupones', id),
        e = d.evento;
    let lista = d.cupones;
    contenido.innerHTML = `<header class="iv-mod-heading">
        <a class="iv-icon" data-volver href="${ruta('publicaciones')}" aria-label="Volver a Mis publicaciones">${icono('volver')}</a>
        <div class="min-w-0 flex-1"><h1>Cupones y descuentos</h1><p class="iv-muted">Entradas de demostración · Sin cobros reales</p></div>
        <button class="iv-btn" id="nuevo-cupon">${icono('mas')} Crear cupón</button></header>
        <section class="iv-gate-event iv-panel"><div><div class="iv-gate-cover">${portada(e)}</div><div>
            <span class="iv-mod-status" data-tono="revisando">${precio(e)}</span>
            <h2>${seguro(e.titulo)}</h2>
            <p>${icono('calendario', 'size-4')} ${fechaCupon(e.fecha + ' ' + e.hora)}</p>
            <p>${icono('pin', 'size-4')} ${seguro([e.nombre_lugar, e.ciudad].filter(Boolean).join(' · '))}</p>
        </div></div>${e.permisos.includes('estadisticas') ? `<a href="${ruta('estadisticas', id)}" class="iv-btn-light shrink-0">${icono('grafico')} Estadísticas</a>` : ''}</section>
        ${e.precio_uyu > 0 ? '' : '<p class="iv-muted">Este evento es gratuito. Los cupones se podrán canjear si le asignás un precio a la entrada.</p>'}
        <div class="iv-mod-counts" id="metricas-cupon"></div>
        <form id="filtros-cupon" class="iv-panel">
            <label class="iv-label">Buscar por código<input type="search" class="iv-input" name="codigo" placeholder="Ej. VERANO25" maxlength="30"></label>
            <button class="iv-btn-light lg:hidden" type="button" aria-controls="opciones-cupon" aria-expanded="false" id="abrir-filtros-cupon">${icono('ajustes', 'size-4')} Filtros</button>
            <div id="opciones-cupon"><label class="iv-label">Estado<select name="estado" class="iv-input"><option value="">Todos</option>
                <option>Activo</option><option>Pausado</option><option>Agotado</option><option>Vencido</option><option value="Usados">Con usos</option></select></label>
            <label class="iv-label">Descuento (%)<input class="iv-input" type="number" name="descuento" min="1" max="100" inputmode="numeric" placeholder="Todos"></label>
            <label class="iv-label">Vencimiento<input class="iv-input" type="date" name="vence"></label></div>
        </form>
        <div class="iv-cp-results"><h2 aria-live="polite"></h2><button class="iv-btn-light" id="limpiar-cupon">Limpiar filtros</button></div>
        <div id="lista-cupones"></div>`;
    const volver = contenido.querySelector('[data-volver]');
    const anterior = document.referrer ? new URL(document.referrer) : null;
    if (
        anterior?.origin === location.origin &&
        anterior.searchParams.get('id') === id &&
        ['evento', 'estadisticas'].includes(anterior.searchParams.get('ruta'))
    ) {
        const origen = anterior.searchParams.get('ruta');
        volver.href = ruta(origen, id);
        volver.setAttribute(
            'aria-label',
            origen === 'evento' ? 'Volver al evento' : 'Volver a Estadísticas'
        );
    } else if (typeof prepararRetorno === 'function') prepararRetorno();
    const panel = document.getElementById('editor-cupon'),
        filtros = document.getElementById('filtros-cupon');
    const tarjetas = document.getElementById('lista-cupones'),
        metricas = document.getElementById('metricas-cupon');
    const limpiar = document.getElementById('limpiar-cupon');
    const abrirFiltros = document.getElementById('abrir-filtros-cupon');
    abrirFiltros.onclick = () =>
        abrirFiltros.setAttribute(
            'aria-expanded',
            String(abrirFiltros.getAttribute('aria-expanded') !== 'true')
        );
    function filtrar() {
        const f = Object.fromEntries(new FormData(filtros));
        const encontrados = filtrarCupones(lista, f);
        for (const b of metricas.querySelectorAll('button'))
            b.setAttribute('aria-pressed', String(b.dataset.estado === f.estado));
        const cantidad = [f.estado, f.descuento, f.vence].filter(Boolean).length;
        abrirFiltros.lastChild.textContent = cantidad ? ' Filtros (' + cantidad + ')' : ' Filtros';
        limpiar.disabled = !Object.values(f).some(Boolean);
        contenido.querySelector('.iv-cp-results h2').textContent =
            encontrados.length === 1 ? '1 cupón' : encontrados.length + ' cupones';
        tarjetas.innerHTML =
            encontrados.map(tarjetaCupon).join('') ||
            `<div class="iv-panel col-span-full flex flex-col items-center gap-2 text-center">
            <img src="public/img/bruno.webp" alt="" width="86" height="86" class="object-contain">
            <strong>${lista.length ? 'No encontramos coincidencias' : 'Creá tu primer cupón'}</strong>
            <span class="iv-muted">${lista.length ? 'Probá con otro código o limpiá los filtros.' : 'Elegí un descuento y compartí el código con tus asistentes.'}</span></div>`;
    }
    function dibujar() {
        const datos = [
            ['Activo', 'Activos', 'check', 'resuelto'],
            ['Usados', 'Usos totales', 'entrada', 'revisando'],
            ['Agotado', 'Agotados', 'bloqueo', 'abierto'],
            ['Vencido', 'Vencidos', 'reloj', 'descartado'],
        ];
        metricas.innerHTML = datos
            .map(([k, t, i, tono]) => {
                const n =
                    k === 'Usados'
                        ? lista.reduce((s, c) => s + Number(c.usos), 0)
                        : lista.filter((c) => c.estado === k).length;
                return `<button data-estado="${k}" data-tono="${tono}"><span>${icono(i)}</span><strong>${n.toLocaleString('es-UY')}</strong><small>${t}</small></button>`;
            })
            .join('');
        filtrar();
    }
    async function guardar(accion, datos, mensaje) {
        const r = await api(accion, id, datos);
        lista = r.cupones;
        if (accion !== 'pausar-cupon') filtros.reset();
        dibujar();
        aviso(mensaje);
    }
    filtros.onsubmit = (ev) => ev.preventDefault();
    filtros.oninput = filtrar;
    limpiar.onclick = () => {
        filtros.reset();
        filtrar();
    };
    metricas.onclick = (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const estado = filtros.elements.estado;
        estado.value = estado.value === b.dataset.estado ? '' : b.dataset.estado;
        filtrar();
    };
    document.getElementById('nuevo-cupon').onclick = () =>
        prepararEditorCupon(panel, e, lista, null, false, guardar);
    tarjetas.onclick = async (ev) => {
        const b = ev.target.closest('[data-cp]');
        if (!b) return;
        const c = lista.find((it) => Number(it.id) === Number(b.closest('article').dataset.cupon));
        if (!c) return;
        const accion = b.dataset.cp;
        if (accion === 'copiar') {
            try {
                await navigator.clipboard.writeText(c.codigo);
                aviso('Código copiado.');
            } catch {
                modal(
                    `<label class="iv-label">Copiá este código<input class="iv-input" readonly value="${seguro(c.codigo)}"></label>`
                );
                dialogo.querySelector('input').select();
            }
        } else if (accion === 'pausa') {
            b.disabled = true;
            try {
                await guardar(
                    'pausar-cupon',
                    { id_cupon: c.id, pausado: !c.pausado },
                    c.pausado ? 'Cupón reactivado.' : 'Cupón pausado.'
                );
            } catch (err) {
                aviso(err.message);
            } finally {
                b.disabled = false;
            }
        } else prepararEditorCupon(panel, e, lista, c, accion === 'duplicar', guardar);
    };
    dibujar();
}
