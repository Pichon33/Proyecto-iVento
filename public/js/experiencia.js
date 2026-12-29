/* iVento: JavaScript sin React. Cada pantalla usa los mismos datos PHP/MySQL. */
'use strict';
const pagina = document.body.dataset.pagina;
const parametros = new URLSearchParams(location.search);
const contenido = document.getElementById('app-contenido') || document.getElementById('contenido');
const dialogo = document.getElementById('dialogo');
let sesion,
    eventos = [],
    eventoActual,
    miUbicacion;
let puntosEditor = [];
let listasActuales = [],
    gruposActuales = [];
let temporizadorAviso;
let mapaDetalle;
const formulariosEnviando = new WeakSet();

function icono(nombre, clase = 'h-5 w-5') {
    return `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="public/img/iconos.svg?v=7#${nombre}"></use></svg>`;
}
function seguro(valor) {
    return String(valor ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}
function ruta(nombre, id = '') {
    return 'index.php?ruta=' + encodeURIComponent(nombre) + (id ? '&id=' + encodeURIComponent(id) : '');
}
function imagenSegura(url) {
    return /^index[.]php[?]ruta=api&accion=foto-evento&id=[0-9]+$/.test(url) ||
        /^(public\/img\/|https?:\/\/)/i.test(url || '')
        ? seguro(url)
        : '';
}
function fechaBonita(fecha) {
    const d = new Date(String(fecha).slice(0, 10) + 'T12:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('es-UY', { day: 'numeric', month: 'short' });
}
function precio(e) {
    return Number(e.precio_uyu) > 0
        ? '$ ' + Number(e.precio_uyu).toLocaleString('es-UY') + ' UYU'
        : 'Gratis';
}
function vacio(titulo, detalle = '') {
    return `<div class="iv-empty"><p class="mb-1 font-semibold">${seguro(titulo)}</p>${detalle ? `<p class="m-0">${seguro(detalle)}</p>` : ''}</div>`;
}
function vacioBruno(titulo, detalle, buscar = false) {
    return `<div class="iv-empty iv-empty-bruno"><img src="public/img/bruno.webp" width="120" height="120" alt="" loading="lazy"><div><p class="iv-empty-title">${seguro(titulo)}</p><p>${seguro(detalle)}</p>${buscar ? '<button type="button" class="iv-btn-light mt-3" data-limpiar-busqueda>Limpiar filtros</button>' : `<a class="iv-btn-light mt-3" href="${ruta('eventos')}">Explorar eventos</a>`}</div></div>`;
}
function aviso(texto) {
    const el = document.getElementById('aviso');
    el.textContent = texto;
    el.classList.remove('hidden');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => el.classList.add('hidden'), 5500);
}
function modal(html) {
    document.getElementById('dialogo-contenido').innerHTML = html;
    if (!dialogo.open) dialogo.showModal();
}
document.addEventListener('click', (e) => {
    if (e.target.closest('[data-limpiar-busqueda]')) document.getElementById('limpiar-filtros')?.click();
});
function necesitaCuenta(idEvento = eventoActual?.id_evento) {
    if (sesion.usuario) return false;
    const regreso =
        Number.isSafeInteger(Number(idEvento)) && Number(idEvento) > 0 ? '&evento=' + Number(idEvento) : '';
    modal(
        `<h2 class="iv-section-title">Tus planes, siempre a mano</h2><p class="iv-muted">Ingresá para guardar eventos, participar y compartir con tu comunidad.</p><div class="flex gap-2"><a class="iv-btn" href="${ruta('login') + regreso}">Ingresar</a><a class="iv-btn-light" href="${ruta('registro') + regreso}">Crear cuenta</a></div>`
    );
    return true;
}
async function api(accion, id = '', datos, filtros = {}) {
    const opciones = { credentials: 'same-origin', headers: {} };
    if (datos !== undefined) {
        opciones.method = 'POST';
        opciones.headers['X-CSRF-Token'] = sesion.csrf;
        if (datos instanceof FormData) opciones.body = datos;
        else {
            opciones.headers['Content-Type'] = 'application/json';
            opciones.body = JSON.stringify(datos);
        }
    }
    const respuesta = await fetch(
        ruta('api', id) + '&accion=' + encodeURIComponent(accion) + '&' + new URLSearchParams(filtros),
        opciones
    );
    let resultado;
    try {
        resultado = await respuesta.json();
    } catch {
        throw Error('No se pudo leer la respuesta del servidor.');
    }
    if (!respuesta.ok || resultado.error)
        throw Object.assign(Error(resultado.error || 'No se pudo completar la acción.'), {
            status: respuesta.status,
            usada: resultado.usada === true,
        });
    return resultado;
}
function portada(e) {
    const c = categoriaVisual(e.categoria),
        url = imagenSegura(e.imagen);
    return url
        ? `<img src="${url}" alt="" loading="lazy" class="h-44 w-full object-cover">`
        : `<div class="h-44 flex items-center justify-center overflow-hidden bg-gradient-to-br ${c.fondo}">${icono(c.icono, 'h-20 w-20 text-white/35')}</div>`;
}
function ciudadEventoHtml(e) {
    const ciudad = String(e.ciudad ?? '').trim() || e.ciudad_tarjeta;
    return ciudad ? `<span class="block font-semibold">${seguro(ciudad)}</span>` : '';
}
function textoAsistentes(evento) {
    const cantidad = Number(evento.asistentes) || 0;
    if (evento.pasado) return cantidad === 1 ? '1 anotado' : `${cantidad} anotados`;
    return cantidad === 1 ? '1 va' : `${cantidad} van`;
}

function tarjeta(e) {
    const corazon =
        pagina === 'perfil' && parametros.get('vista') === 'visitante'
            ? ''
            : `<button class="iv-heart" data-accion="favorito" data-id="${e.id_evento}" aria-pressed="${Boolean(e.favorito)}" aria-label="${e.favorito ? 'Quitar de guardados' : 'Guardar'} ${seguro(e.titulo)}">${icono('corazon')}</button>`;
    const estado = Number(e.cancelado)
        ? 'Cancelado'
        : e.pasado
          ? 'Finalizado'
          : e.estado !== 'Aprobado'
            ? 'Pendiente'
            : e.tipo_publicacion;
    const etiquetaCiudad = ciudadEventoHtml(e);
    const lugar = seguro(e.nombre_lugar);
    return `<article class="iv-event-card">${corazon}<a class="flex h-full flex-col no-underline" href="${ruta('evento', e.id_evento)}">${portada(e)}<div class="flex flex-1 flex-col p-4 wrap-anywhere"><div class="mb-3 flex flex-wrap items-center justify-between gap-2"><span class="iv-badge">${seguro(e.categoria)}</span><span class="text-xs font-semibold text-teal-700 dark:text-teal-300">${precio(e)}</span></div><h3 class="mb-2 text-lg font-bold">${seguro(e.titulo)}</h3><p class="iv-muted mb-2 flex items-center gap-2">${icono('calendario', 'h-4 w-4')} ${fechaBonita(e.fecha)} · ${seguro(e.hora.slice(0, 5))}</p><p class="iv-muted mb-3 flex items-start gap-2">${icono('pin', 'mt-1 h-4 w-4 shrink-0')}<span class="min-w-0">${etiquetaCiudad}${lugar}</span></p><div class="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-iv-line"><span>${seguro(estado)}</span><span>${textoAsistentes(e)} · ${Number(e.valoracion) > 0 ? icono('estrella', 'iv-svg') + ' ' + Number(e.valoracion).toFixed(1) : 'Sin valoraciones'}</span></div></div></a></article>`;
}
function cuadrilla(filas) {
    return filas.length
        ? `<div class="iv-profile-events">${filas.map((e) => tarjeta(e)).join('')}</div>`
        : vacio('Todavía no hay eventos para mostrar.');
}
function tituloPagina(kicker, titulo, descripcion = '') {
    return `<div class="mb-6"><span class="iv-kicker">${seguro(kicker)}</span><h1 class="iv-title">${seguro(titulo)}</h1>${descripcion ? `<p class="iv-muted mb-0">${seguro(descripcion)}</p>` : ''}</div>`;
}
function distancia(e) {
    if (!miUbicacion || e.lat === null || e.lng === null) return Infinity;
    const rad = (x) => (x * Math.PI) / 180,
        a = miUbicacion.lat,
        b = miUbicacion.lng;
    const s =
        Math.sin(rad(e.lat - a) / 2) ** 2 +
        Math.cos(rad(a)) * Math.cos(rad(e.lat)) * Math.sin(rad(e.lng - b) / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(Math.max(0, s)), Math.sqrt(Math.max(0, 1 - s)));
}
function localizar() {
    return new Promise((resolver, rechazar) => {
        if (!navigator.geolocation)
            return rechazar(Error('Tu navegador no permite consultar la ubicación.'));
        navigator.geolocation.getCurrentPosition(
            (p) => {
                miUbicacion = { lat: p.coords.latitude, lng: p.coords.longitude };
                resolver(miUbicacion);
            },
            (e) =>
                rechazar(
                    Error(
                        e.code === 1
                            ? 'No se concedió el permiso de ubicación. Podés seguir explorando el mapa.'
                            : 'No pudimos obtener tu ubicación. Intentá nuevamente.'
                    )
                ),
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
    });
}

function avatar(nombre, url, tamano = 'h-12 w-12') {
    const inicial = seguro((nombre || 'i').slice(0, 1).toUpperCase());
    const imagen = imagenSegura(url);
    return `<span class="${tamano} relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-500 to-violet-600 text-xl font-bold text-white">${inicial}${imagen ? `<img data-avatar src="${imagen}" alt="" class="absolute inset-0 h-full w-full object-cover">` : ''}</span>`;
}
// Si una foto antigua ya no existe, se conserva la inicial como alternativa.
document.addEventListener(
    'error',
    (evento) => {
        if (evento.target.matches?.('img[data-avatar]')) evento.target.remove();
    },
    true
);
async function perfil() {
    const previa = pagina === 'perfil' && parametros.get('vista') === 'visitante';
    const d = await api(
        'perfil',
        pagina === 'usuario' ? parametros.get('id') : '',
        undefined,
        previa ? { vista: 'visitante' } : {}
    );
    const p = d.perfil,
        l = d.logros;
    const seguidores = Number(p.seguidores) || 0;
    const textoSeguidores = seguidores === 1 ? '1 seguidor' : `${seguidores} seguidores`;
    contenido.innerHTML = `<div class="iv-profile-layout">
    ${
        d.vistaPrevia
            ? '<h1 class="sr-only">Perfil público</h1>'
            : `<header class="mb-5 flex items-center gap-3 max-[380px]:gap-1.5">
        <a class="iv-profile-icon" data-volver href="${ruta(p.propio ? 'menu' : 'comunidad')}" aria-label="${p.propio ? 'Volver a Mi espacio' : 'Volver a la comunidad'}">${icono('volver')}</a>
        <h1 class="m-0 min-w-0 flex-1 text-2xl font-bold tracking-tight max-[380px]:text-xl sm:text-3xl">${p.propio ? 'Mi perfil' : 'Perfil'}</h1>
        ${p.propio ? `<a class="iv-btn max-sm:px-3" href="${ruta('perfil/editar')}">${icono('lapiz', 'hidden size-4 sm:block')} Editar perfil</a><button id="perfil-configurar" class="iv-profile-icon" type="button" aria-label="Configurar mi cuenta" title="Configurar mi cuenta">${icono('engranaje')}</button>` : ''}
    </header>`
    }
    <section class="mb-5" aria-label="Resumen del perfil">
        <div class="iv-profile-identity">
            <div class="relative shrink-0">
                <div class="iv-profile-avatar">${avatar(p.username, p.avatar, 'h-full w-full')}</div>
                ${p.propio ? `<a class="iv-profile-camera" href="${ruta('perfil/editar')}#foto-perfil" aria-label="Cambiar foto de perfil" title="Cambiar foto de perfil">${icono('camara')}</a>` : ''}
            </div>
            <div class="min-w-0">
                <h2 class="m-0 break-words text-2xl font-bold leading-tight tracking-tight sm:text-3xl">${seguro(p.username)}</h2>
                ${['Administrador', 'Organizador'].includes(p.rol) ? `<span class="iv-profile-role">${icono(p.rol === 'Administrador' ? 'escudo' : 'calendario', 'size-4')}${seguro(p.rol)}</span>` : ''}
                ${nivelPerfil(l)}
                <p class="iv-muted mb-0 mt-2 text-xs">${textoSeguidores}${p.ubicacion ? ' · ' + seguro(p.ubicacion) : ''}</p>
            </div>
        </div>
        ${
            p.propio
                ? `<div class="iv-profile-progress">
            <div><span>${100 - (l.puntos % 100)} puntos para el nivel ${l.nivel + 1}</span><strong>${l.puntos % 100} / 100</strong></div>
            <progress value="${l.puntos % 100}" max="100" aria-label="Progreso al nivel ${l.nivel + 1}"></progress>
        </div>`
                : ''
        }
        ${p.bio ? `<p class="iv-muted mt-4 whitespace-pre-line break-words text-sm">${seguro(p.bio)}</p>` : ''}
        ${!p.propio && (p.permiteSeguir || p.siguiendo) ? `<button class="iv-btn mt-4 w-full disabled:opacity-70" ${d.vistaPrevia ? 'disabled' : 'data-accion="seguir"'} data-id="${p.id_usuario}" data-activo="${!p.siguiendo}">${p.siguiendo ? 'Dejar de seguir' : 'Seguir'}</button>` : ''}
        ${estadisticasPerfil(d)}
    </section>
    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]"><div class="min-w-0 space-y-5">
        ${
            p.propio
                ? `<section class="iv-profile-card">
            <header class="iv-profile-card-heading"><h2>${icono('persona')} Datos personales</h2></header>
            <a class="iv-profile-row" href="${ruta('perfil/editar')}#nombre-perfil">${icono('persona')}<span><small>Nombre de usuario</small><strong>${seguro(p.username)}</strong></span>${icono('flecha', 'h-4 w-4')}</a>
            <a class="iv-profile-row" href="${ruta('perfil/editar')}#correo-perfil">${icono('correo')}<span><small>Correo electrónico</small><strong>${seguro(d.email)}</strong></span>${icono('flecha', 'h-4 w-4')}</a>
        </section>`
                : ''
        }
        ${interesesPerfil(p)}
        ${p.propio ? agendaPerfil() : ''}
        ${creadosPerfil(p, d.eventos)}
    </div>
    <aside class="space-y-5">${insigniasPerfil(d)}
    ${p.propio ? accesosPerfil() : d.vistaPrevia ? '' : `<section class="iv-panel space-y-3"><button class="iv-btn-light w-full" data-accion="reportar" data-tipo="usuario" data-id="${p.id_usuario}">Reportar perfil</button><button class="iv-btn-light w-full" data-accion="bloquear" data-id="${p.id_usuario}" data-activo="true">Bloquear usuario</button></section>`}</aside></div></div>`;
    if (typeof prepararRetorno === 'function') prepararRetorno();
    iniciarEstadisticas(d);
    iniciarCreados(d);
    if (p.propio) {
        iniciarAgenda(d.planes);
        document.getElementById('perfil-intereses').addEventListener('click', () => editarIntereses(p));
        document.getElementById('perfil-configurar').addEventListener('click', () => panelConfiguracion(d));
    }
}

// Los botones comparten un único manejador. data-accion indica qué operación PHP ejecutar.
document.addEventListener('click', async (ev) => {
    const boton = ev.target.closest('[data-accion]');
    if (!boton || boton.disabled) return;
    const accion = boton.dataset.accion,
        id = boton.dataset.id || eventoActual?.id_evento || '';
    if (accion === 'usar-sugerencia') {
        document.getElementById('form-evento').elements.descripcion.value =
            document.getElementById('texto-sugerido').value;
        document.getElementById('form-evento').actualizar();
        dialogo.close();
        return;
    }
    if (accion === 'compartir') {
        const url = new URL(ruta('evento', eventoActual.id_evento), location.href).href;
        modal(
            `<h2 class="iv-section-title">Compartí este plan</h2><label class="iv-label">Enlace al evento<input class="iv-input" readonly value="${seguro(url)}"></label><p class="iv-muted mt-3">Copiá el enlace y compartilo con quien quieras.</p>`
        );
        return;
    }
    if (necesitaCuenta(accion === 'favorito' ? id : eventoActual?.id_evento)) return;
    boton.disabled = true;
    try {
        switch (accion) {
            case 'favorito': {
                const activo = boton.getAttribute('aria-pressed') !== 'true';
                await api('favorito', id, { activo });
                const e = eventos.find((e) => e.id_evento === Number(id));
                if (e) e.favorito = activo;
                boton.setAttribute('aria-pressed', activo);
                boton.setAttribute(
                    'aria-label',
                    (activo ? 'Quitar de guardados' : 'Guardar') +
                        ' ' +
                        (e?.titulo || eventoActual?.titulo || 'evento')
                );
                aviso(activo ? 'Evento guardado.' : 'Evento quitado de guardados.');
                if (pagina === 'evento' && eventoActual?.id_evento === Number(id))
                    eventoActual.favorito = activo;
                break;
            }
            case 'participar': {
                const r = await api('participar', id, { estado: boton.dataset.valor });
                aviso(
                    r.estado === 'espera'
                        ? 'Te agregamos a la lista de espera.'
                        : 'Tu respuesta quedó guardada.'
                );
                await detalleEvento();
                break;
            }
            case 'valorar':
                await api('valorar', id, { estrellas: Number(boton.dataset.valor) });
                aviso('Gracias por tu valoración.');
                await detalleEvento();
                break;
            case 'asistencia': {
                dialogo.close();
                const posicion = await localizar();
                await api('asistencia', id, posicion);
                aviso('¡Asistencia confirmada!');
                await detalleEvento();
                break;
            }
            case 'ocultar-foto':
                await api(accion, id, {});
                aviso('Foto ocultada.');
                await detalleEvento();
                break;
            case 'seguir':
                await api('seguir', id, { activo: boton.dataset.activo === 'true' });
                if (pagina === 'evento') await detalleEvento();
                else await perfil();
                break;
            case 'bloquear':
                await api('bloquear', id, { activo: boton.dataset.activo === 'true' });
                if (pagina === 'usuario') location.href = ruta('comunidad');
                else await perfil();
                break;
            case 'invitacion':
                modal(
                    `<h2 class="iv-section-title">Un plan por invitación</h2><form data-form="invitacion" class="space-y-4"><label class="iv-label">Código del evento<input class="iv-input" name="codigo" maxlength="32" required></label><button class="iv-btn">Abrir evento</button></form>`
                );
                break;
            case 'reportar':
                modal(
                    `<h2 class="iv-section-title">Reportar ${seguro(boton.dataset.tipo)}</h2><form data-form="reportar" data-id="${id}" class="space-y-4"><input type="hidden" name="tipo" value="${seguro(boton.dataset.tipo)}"><label class="iv-label">¿Qué deberíamos revisar?<textarea class="iv-input" name="motivo" rows="4" maxlength="500" required></textarea></label><button class="iv-btn">Enviar reporte</button></form>`
                );
                break;
            case 'cancelar':
                modal(
                    `<h2 class="iv-section-title">${Number(eventoActual.cancelado) ? 'Reactivar' : 'Cancelar'} evento</h2><p class="iv-muted">Se avisará a las personas que participan o están interesadas.</p><form data-form="confirmar-cancelacion"><button class="iv-btn">${Number(eventoActual.cancelado) ? 'Reactivar evento' : 'Confirmar cancelación'}</button></form>`
                );
                break;
            case 'duplicar': {
                const r = await api('duplicar', id, {});
                location.href = ruta('editar-evento', r.id);
                break;
            }
        }
    } catch (error) {
        aviso(error.message);
    } finally {
        boton.disabled = false;
    }
});
document.addEventListener('change', async (ev) => {
    const selector = ev.target.closest('[data-select]');
    if (!selector || !selector.value) return;
    if (necesitaCuenta()) return;
    try {
        const accion = selector.dataset.select;
        await api(
            accion,
            eventoActual.id_evento,
            accion === 'lista-evento' ? { lista: selector.value } : { grupo: selector.value }
        );
        aviso(accion === 'lista-evento' ? 'Guardado en tu lista.' : 'Plan compartido con el grupo.');
    } catch (e) {
        aviso(e.message);
    }
    selector.value = '';
});
document.addEventListener('submit', async (ev) => {
    const form = ev.target.closest('[data-form]');
    if (!form) return;
    ev.preventDefault();
    if (formulariosEnviando.has(form) || necesitaCuenta()) return;
    const accion = form.dataset.form;
    if (accion === 'guardar-evento' && !form.validarEnvio(ev.submitter)) return;
    const boton = form.querySelector('button[type=submit],button:not([type])');
    if (boton) boton.disabled = true;
    formulariosEnviando.add(form);
    form.setAttribute('aria-busy', 'true');
    try {
        const fd = new FormData(form);
        let datos = Object.fromEntries(fd.entries());
        if (accion === 'guardar-evento') {
            fd.set('recorrido', JSON.stringify(puntosEditor));
            if (form.portada) fd.set('imagen', form.portada, form.portada.name);
            else fd.delete('imagen');
            const r = await api(
                'guardar-evento',
                pagina === 'editar-evento' ? parametros.get('id') : '',
                fd
            );
            await form.eliminarBorrador();
            publicacionGuardada(r);
            return;
        }
        if (accion === 'confirmar-cancelacion') {
            await api('cancelar', eventoActual.id_evento, { cancelado: !Number(eventoActual.cancelado) });
            dialogo.close();
            await detalleEvento();
            aviso('Estado del evento actualizado.');
            return;
        }
        const id =
            form.dataset.id ||
            (['bio', 'invitacion'].includes(accion) ? '' : eventoActual?.id_evento || '');
        const r = await api(accion, id, accion === 'foto' ? fd : datos);
        if (accion === 'invitacion') {
            location.href = ruta('evento', r.id);
            return;
        }
        if (accion === 'entrada') {
            location.href = ruta('entradas', id);
            return;
        }
        if (accion === 'reportar') {
            dialogo.close();
            aviso('Reporte enviado para revisión.');
            return;
        }
        if (['comentar', 'foto'].includes(accion)) {
            form.reset();
            await detalleEvento();
        } else if (accion === 'bio') {
            dialogo.close();
            await perfil();
        } else form.reset();
        aviso(r.mensaje || 'Cambios guardados.');
    } catch (error) {
        if (accion === 'guardar-evento') {
            document.getElementById('revision').close();
            const el = document.getElementById('error-evento');
            el.textContent = error.message;
            el.classList.remove('hidden');
            el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } else aviso(error.message);
    } finally {
        formulariosEnviando.delete(form);
        form.removeAttribute('aria-busy');
        if (boton) boton.disabled = false;
    }
});

async function iniciar() {
    try {
        if (pagina === 'home') {
            sesion = JSON.parse(document.getElementById('datos-inicio').textContent);
            eventos = [...sesion.destacados, ...sesion.cerca];
            iniciarPortada(sesion);
            return;
        }
        if (pagina === 'perfil' && parametros.get('vista') === 'visitante') {
            await perfil();
            return;
        }
        sesion = await api(
            'inicio',
            '',
            undefined,
            pagina === 'mapa' ? { ciudad: parametros.get('ciudad') || '' } : { resumen: 1 }
        );
        eventos = sesion.eventos;
        if (typeof contadorAvisos === 'function') contadorAvisos(sesion.avisos || 0);
        if (pagina === 'eventos') iniciarCatalogo();
        else if (pagina === 'mapa') explorar();
        else if (pagina === 'evento') {
            await detalleEvento();
            const ancla = location.hash.slice(1);
            if (/^(comentario-\d+|comentarios|ubicacion-evento)$/.test(ancla)) {
                if (ancla.startsWith('comentario'))
                    contenido.querySelector('[data-panel="comentarios"]')?.click();
                const destino = document.getElementById(ancla);
                if (destino) {
                    if (destino.tagName === 'DETAILS') destino.open = true;
                    requestAnimationFrame(() => destino.scrollIntoView({ block: 'center' }));
                } else aviso('El comentario ya no está disponible.');
            }
        } else if (['perfil', 'usuario'].includes(pagina)) await perfil();
        else if (pagina === 'favoritos') await guardados();
        else if (pagina === 'comunidad') await comunidad();
        else if (pagina === 'notificaciones') await notificaciones();
        else if (pagina === 'entradas') await entradas();
        else if (pagina === 'colaboradores') await gestionEquipo();
        else if (pagina === 'cupones') await panelCupones();
        else if (pagina === 'estadisticas') await estadisticasEvento();
        else if (pagina === 'control-acceso') await controlAcceso();
        else if (pagina === 'publicaciones') await misPublicaciones();
        else if (pagina === 'moderacion') await moderacion();
        else if (pagina === 'lista') await listaPublica();
        else if (['crear-evento', 'editar-evento'].includes(pagina)) await formularioEvento();
        // Las secciones de estas dos vistas se crean después de cargar los datos.
        if (['crear-evento', 'editar-evento'].includes(pagina) && typeof prepararRetorno === 'function')
            prepararRetorno();
        if (['#guardados', '#intereses'].includes(location.hash)) {
            const seccion = document.getElementById(location.hash.slice(1));
            seccion?.focus({ preventScroll: true });
            seccion?.scrollIntoView({ block: 'start' });
        }
    } catch (error) {
        contenido.innerHTML =
            tituloPagina('iVento', 'No pudimos abrir esta página') +
            vacio(error.message) +
            `<a class="iv-btn mt-5" href="${ruta('eventos')}">Volver a eventos</a>`;
    }
}
iniciar();
