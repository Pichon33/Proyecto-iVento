'use strict';

function estadoDetalle(e) {
    if (Number(e.cancelado)) return 'Cancelado';
    if (e.estado !== 'Aprobado') return e.estado || 'Pendiente';
    return e.pasado ? 'Finalizado' : e.en_curso ? 'En curso' : 'Próximo';
}

function portadaDetalle(e) {
    const estado = estadoDetalle(e);
    return `<header class="iv-detail-hero">
        <img src="${portadaCatalogo(e)}" alt="" fetchpriority="high">
        <div class="relative flex gap-2">
            <a class="iv-icon mr-auto" href="${ruta('eventos')}" data-volver aria-label="Volver a Eventos" title="Volver a Eventos">${icono('volver')}</a>
            <button class="iv-icon" data-accion="favorito" data-id="${e.id_evento}" aria-pressed="${Boolean(e.favorito)}" aria-label="${e.favorito ? 'Quitar de guardados' : 'Guardar'} ${seguro(e.titulo)}">${icono('corazon')}</button>
            <button class="iv-icon" data-accion="compartir" aria-label="Compartir evento" title="Compartir evento">${icono('compartir')}</button>
        </div>
        <div class="relative px-1 pb-1 sm:p-2">
            <div class="flex flex-wrap gap-2">
                <span class="iv-badge">${icono(categoriaVisual(e.categoria).icono, 'size-4')}${seguro(e.categoria)}</span>
                <span class="iv-badge bg-slate-950/75">${seguro(estado)}</span>
                <span class="iv-badge bg-white text-slate-950">${precio(e)}</span>
            </div>
            <h1 class="mb-0 mt-3 text-3xl font-bold leading-tight sm:text-4xl">${seguro(e.titulo)}</h1>
        </div>
    </header>`;
}

function bloqueDetalle(id, dibujo, titulo, cuerpo, abierto = false) {
    return `<details class="iv-profile-card iv-detail-block" id="${id}" ${abierto ? 'open' : ''}>
        <summary>${icono(dibujo)}${titulo}${icono('flecha', 'ml-auto size-4')}</summary>
        <div class="pt-3">${cuerpo}</div>
    </details>`;
}

function fechaDetalle(fecha) {
    return new Date(fecha + 'T12:00:00').toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function estrellasResumen(promedio) {
    const estrellas = icono('estrella', 'size-4').repeat(5);
    const porcentaje = Math.round(Math.min(5, Math.max(0, promedio)) * 20);
    return `<span class="iv-detail-stars" aria-hidden="true">${estrellas}<span style="width:${porcentaje}%">${estrellas}</span></span>`;
}

function resumenDetalle(e) {
    const fecha = fechaDetalle(e.fecha);
    const ciudad = e.ciudad || e.ciudad_tarjeta || '';
    const votos = Number(e.valoraciones) || 0;
    const promedio = votos ? Number(e.valoracion).toFixed(1) : 0;
    const hora =
        e.hora.slice(0, 5) +
        (e.hora_fin && (!e.fecha_fin || e.fecha_fin === e.fecha) ? ' – ' + e.hora_fin.slice(0, 5) : '');
    const items = [
        ['calendario', 'Fecha', fecha, 'descripcion-evento'],
        ['reloj', 'Horario', hora, 'descripcion-evento'],
        [
            'pin',
            'Lugar',
            [e.nombre_lugar, ciudad].filter(Boolean).join(' · ') || e.direccion || 'A confirmar',
            'ubicacion-evento',
        ],
        ['entrada', 'Entrada', precio(e), 'acceso-evento'],
        [
            'comunidad',
            e.pasado ? 'Anotados' : 'Van',
            Number(e.asistentes) + (e.cupo ? ' / ' + Number(e.cupo) : ''),
            'acceso-evento',
        ],
        [
            'estrella',
            'Valoración',
            votos ? promedio + ' (' + votos + ')' : 'Sin votos',
            'valoraciones',
            estrellasResumen(promedio),
        ],
    ];
    return `<div class="iv-detail-facts">${items
        .map(
            ([ico, label, value, target, extra = '']) => `
        <button data-destino="${target}">${icono(ico, 'size-4')}<small>${label}</small><strong>${seguro(value)}${extra}</strong></button>`
        )
        .join('')}</div>`;
}

function accionPrincipal(e) {
    const estado = estadoDetalle(e);
    if (estado === 'Finalizado')
        return `<button class="iv-btn" data-destino="valoraciones">${icono('estrella')}${e.mi_valoracion ? 'Ver mi valoración' : 'Valorar evento'}</button>`;
    if (estado === 'Cancelado')
        return `<a class="iv-btn" href="${ruta('eventos')}">Ver otros eventos ${icono('flecha')}</a>`;
    if (!['Próximo', 'En curso'].includes(estado)) return '';
    if (e.puede_confirmar && !e.asistencia)
        return `<button class="iv-btn" data-ficha="confirmar">${icono('ubicacion')}Confirmar asistencia</button>`;
    if (e.tiene_entrada)
        return `<a class="iv-btn" href="${ruta('entradas', e.id_evento)}">${icono('entrada')}Ver mi entrada</a>`;
    if (e.asistencia)
        return `<button class="iv-btn" data-destino="acceso-evento">${icono('check')}Asistencia confirmada</button>`;
    if (e.participacion === 'espera')
        return `<button class="iv-btn" data-destino="acceso-evento">En lista de espera</button>`;
    if (e.participacion !== 'voy' && e.cupo && Number(e.asistentes) >= Number(e.cupo))
        return '<button class="iv-btn" data-accion="participar" data-valor="voy">Unirme a la espera</button>';
    if (e.entradas_agotadas && e.precio_uyu > 0)
        return '<button class="iv-btn" data-destino="acceso-evento">Entradas agotadas</button>';
    if (e.precio_uyu > 0 || (e.participacion === 'voy' && !e.entradas_agotadas))
        return `<button class="iv-btn" data-destino="acceso-evento">${icono('entrada')}Obtener entrada</button>`;
    if (e.participacion === 'voy')
        return `<button class="iv-btn" data-destino="acceso-evento">${icono('check')}Voy a asistir</button>`;
    return '<button class="iv-btn" data-accion="participar" data-valor="voy">Voy a asistir</button>';
}

function accionesDetalle(e) {
    const principal = accionPrincipal(e);
    if (!principal) return '';
    const interesado = e.participacion === 'interesa';
    let secundaria = '';
    if (estadoDetalle(e) === 'Finalizado')
        secundaria = `<button class="iv-btn-light" data-destino="fotos">${icono('foto')}Fotos</button>`;
    else if (
        !Number(e.cancelado) &&
        e.participacion === 'espera' &&
        (e.tiene_entrada || (e.puede_confirmar && !e.asistencia))
    ) {
        secundaria = '<button class="iv-btn-light" data-destino="acceso-evento">En espera</button>';
    } else if (!Number(e.cancelado)) {
        secundaria =
            e.asistencia || ['voy', 'espera'].includes(e.participacion)
                ? `<button class="iv-btn-light" data-destino="ubicacion-evento">${icono('pin', 'size-4')}Lugar</button>`
                : `<button class="iv-btn-light" data-accion="participar" data-valor="${interesado ? 'no-voy' : 'interesa'}" aria-pressed="${interesado}">${interesado ? icono('check', 'size-4') : ''}Me interesa</button>`;
    }
    return `<div class="iv-detail-actions">${secundaria}${principal}</div>`;
}

function accesoDetalle(e) {
    const activo = ['Próximo', 'En curso'].includes(estadoDetalle(e));
    const espera = e.participacion === 'espera',
        voy = e.participacion === 'voy';
    const lleno = e.cupo && Number(e.asistentes) >= Number(e.cupo);
    let entrada = '';
    if (e.tiene_entrada)
        entrada = `<a class="iv-btn-light w-full" href="${ruta('entradas', e.id_evento)}">${icono('entrada')}Ver mi entrada</a>`;
    else if (activo && e.entradas_agotadas) entrada = '<strong>Entradas agotadas</strong>';
    else if (activo)
        entrada = `<form data-form="entrada" class="space-y-3">
        ${
            e.precio_uyu > 0
                ? `<p class="iv-muted m-0">Entrada de demostración. No se realiza ningún cobro.</p>
            <label class="iv-label">Cupón (opcional)<input class="iv-input" name="cupon" maxlength="30" placeholder="Código de descuento"></label>`
                : ''
        }
        <button class="iv-btn w-full">${icono('entrada')}${e.precio_uyu > 0 ? 'Generar entrada de prueba' : 'Obtener entrada gratis'}</button>
    </form>`;
    return bloqueDetalle(
        'acceso-evento',
        'entrada',
        activo ? 'Entradas y participación' : 'Información de acceso',
        `
        <div class="space-y-3 text-sm">
            <p class="iv-muted m-0">${precio(e)} · ${Number(e.edad_minima) > 0 ? 'A partir de ' + Number(e.edad_minima) + ' años' : 'Todas las edades'} · ${e.cupo ? 'Cupo de ' + Number(e.cupo) + ' personas' : 'Sin límite de cupos'}</p>
            ${entrada}
            ${
                activo
                    ? `<div class="border-t border-slate-200 pt-3 dark:border-iv-line">
                <strong>${espera ? 'Estás en la lista de espera' : voy ? 'Vas a asistir' : e.participacion === 'interesa' ? 'Te interesa este evento' : '¿Te sumás?'}</strong>
                <p class="iv-muted my-2">${espera ? 'Te avisaremos cuando se libere un lugar.' : 'Anotarte en el plan no genera una entrada.'}</p>
                <button class="iv-btn-light w-full" data-accion="participar" data-valor="${voy || espera ? 'no-voy' : 'voy'}">${espera ? 'Salir de la lista' : voy ? 'Ya no voy' : lleno ? 'Unirme a la espera' : 'Voy a asistir'}</button>
            </div>`
                    : ''
            }
            ${e.asistencia ? '<strong class="block">Asistencia confirmada</strong>' : activo && e.lat != null && e.lng != null ? '<p class="iv-muted m-0">Podés confirmar tu asistencia en el lugar desde una hora antes del inicio y hasta que termine.</p>' : ''}
        </div>`
    );
}

function organizadorDetalle(d) {
    const e = d.evento;
    return `<section class="iv-profile-card flex items-center gap-3">
        <a class="flex min-w-0 flex-1 items-center gap-3 text-inherit no-underline" href="${ruta('usuario', e.id_usuario)}">
            ${avatar(e.organizador, e.avatar, 'size-11')}<span class="min-w-0"><small class="iv-muted block">Organiza</small><strong class="block truncate">${seguro(e.organizador)}</strong></span>
        </a>
        ${e.permite_seguir || e.siguiendo ? `<button class="iv-btn-light px-3 text-xs" data-accion="seguir" data-id="${e.id_usuario}" data-activo="${!e.siguiendo}" aria-pressed="${Boolean(e.siguiendo)}">${e.siguiendo ? 'Siguiendo' : 'Seguir'}</button>` : ''}
    </section>`;
}

function descripcionDetalle(e) {
    const otroDia = e.fecha_fin && e.fecha_fin !== e.fecha;
    const fin = [otroDia ? fechaDetalle(e.fecha_fin) : '', (e.hora_fin || '').slice(0, 5)]
        .filter(Boolean)
        .join(' · ');
    return bloqueDetalle(
        'descripcion-evento',
        'calendario',
        'Acerca del evento',
        `
        <p class="iv-muted m-0 font-medium">${fechaDetalle(e.fecha)} · ${seguro(e.hora.slice(0, 5))}${fin ? ' – ' + seguro(fin) : ''}</p>
        <p class="mb-0 mt-3 whitespace-pre-line text-sm leading-relaxed sm:text-base">${seguro(e.descripcion || 'El organizador todavía no agregó una descripción.')}</p>`,
        true
    );
}

function ubicacionDetalle(e) {
    const lugar = [e.nombre_lugar, e.direccion, e.ciudad || e.ciudad_tarjeta].filter(Boolean);
    const punto = e.lat != null && e.lng != null ? Number(e.lat) + ',' + Number(e.lng) : '';
    return bloqueDetalle(
        'ubicacion-evento',
        'pin',
        'Ubicación',
        `
        <p class="iv-muted m-0">${seguro([...new Set(lugar)].join(' · ') || 'Lugar a confirmar')}</p>
        ${
            punto
                ? `${marcoMapa('mapa-detalle', 'Ubicación del evento')}
            <div class="flex flex-wrap gap-2">
                <a class="iv-btn-light flex-1 whitespace-nowrap px-2 text-xs sm:text-sm" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${punto}">${icono('ubicacion', 'size-4')}Google Maps</a>
                <a class="iv-btn-light flex-1 px-2 text-xs sm:text-sm" target="_blank" rel="noopener noreferrer" href="https://waze.com/ul?ll=${punto}&navigate=yes">Waze ${icono('flecha', 'size-4')}</a>
            </div>`
                : ''
        }`,
        true
    );
}

function valoracionesDetalle(d) {
    const e = d.evento,
        total = Number(e.valoraciones) || 0;
    return `<div class="flex items-center gap-5">
        <div class="text-center"><strong class="block text-3xl">${total ? Number(e.valoracion).toFixed(1) : '—'}</strong>
            <small class="iv-muted">${total === 1 ? '1 voto' : total + ' votos'}</small></div>
        <div class="min-w-0 flex-1 space-y-1">${[5, 4, 3, 2, 1]
            .map((n) => {
                const cantidad = Number(d.puntuaciones[n]) || 0;
                return `<div class="flex items-center gap-2 text-xs"><span>${n} ★</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-iv-raised"><div class="h-full rounded-full bg-amber-400" style="width:${total ? (cantidad / total) * 100 : 0}%"></div></div>
                <span class="min-w-5 text-right">${cantidad}</span></div>`;
            })
            .join('')}</div>
    </div>
    <p class="mb-0 mt-5 text-sm font-semibold">${e.mi_valoracion ? 'Tu valoración' : '¿Qué te pareció el evento?'}</p>
    <div class="iv-stars" role="group" aria-label="Valorar evento">${[1, 2, 3, 4, 5]
        .map(
            (n) => `
        <button aria-label="Valorar con ${n} ${n === 1 ? 'estrella' : 'estrellas'}" aria-pressed="${e.mi_valoracion === n}" class="${n <= e.mi_valoracion ? 'seleccionada' : ''}" data-accion="valorar" data-valor="${n}">${icono('estrella', 'size-6')}</button>`
        )
        .join('')}</div>`;
}

function comunidadDetalle(d, activa) {
    const opciones = [
        ['comentarios', 'Comentarios', d.comentarios.length],
        ['fotos', 'Fotos', d.fotos.length],
        ['valoraciones', 'Valoraciones', Number(d.evento.valoraciones) || 0],
    ];
    const paneles = [comentariosDetalle(d), fotosDetalle(d), valoracionesDetalle(d)];
    return `<section id="comunidad-evento" class="iv-profile-card scroll-mt-5">
        <div class="iv-profile-card-heading"><h2>${icono('comunidad')}Comunidad</h2></div>
        <div class="iv-agenda-filters iv-detail-tabs" role="group" aria-label="Comunidad del evento">
            ${opciones.map(([id, nombre, cantidad]) => `<button data-panel="${id}" aria-controls="${id}" aria-pressed="${id === activa}">${nombre}<span class="block text-xs">${cantidad}</span></button>`).join('')}
        </div>
        ${opciones.map(([id, nombre], i) => `<div class="pt-5" id="${id}" data-contenido-panel role="region" aria-label="${nombre}" ${id === activa ? '' : 'hidden'}>${paneles[i]}</div>`).join('')}
    </section>`;
}

function sugerenciasDetalle(lista) {
    if (!lista.length)
        return `<div class="iv-profile-card mt-5 flex flex-wrap items-center justify-between gap-3">
        <p class="iv-muted m-0">Todavía no hay otros eventos próximos.</p>
        <a class="iv-btn-light" href="${ruta('eventos')}">Explorar eventos ${icono('flecha')}</a></div>`;
    return `<section class="mt-7">
        <div class="mb-4 flex items-center justify-between gap-2">
            <h2 class="m-0 text-lg font-bold sm:text-2xl">También te puede interesar</h2>
            <div class="flex gap-2" id="pasos-sugerencias">
                <button class="iv-icon" aria-label="Evento anterior" data-paso-evento="-1">${icono('volver')}</button>
                <button class="iv-icon" aria-label="Evento siguiente" data-paso-evento="1">${icono('flecha')}</button>
            </div>
        </div>
        <div class="iv-related" id="relacionados">${lista.map(tarjetaCatalogo).join('')}</div>
    </section>`;
}

function configurarSugerencias(desplazamiento) {
    const fila = document.getElementById('relacionados');
    if (!fila) return;
    const pasos = document.getElementById('pasos-sugerencias');
    const [anterior, siguiente] = pasos.children;
    function actualizar() {
        const limite = fila.scrollWidth - fila.clientWidth;
        pasos.classList.toggle('hidden', limite <= 1);
        anterior.disabled = fila.scrollLeft <= 1;
        siguiente.disabled = fila.scrollLeft >= limite - 1;
    }
    pasos.addEventListener('click', (ev) => {
        const control = ev.target.closest('button');
        if (!control) return;
        const ancho = fila.firstElementChild.offsetWidth + parseFloat(getComputedStyle(fila).columnGap);
        fila.scrollBy({ left: ancho * Number(control.dataset.pasoEvento) });
    });
    fila.scrollLeft = desplazamiento;
    fila.addEventListener('scroll', actualizar, { passive: true });
    const observador = new ResizeObserver(actualizar);
    observador.observe(fila);
    actualizar();
    return observador;
}

function mapaDeFicha(e) {
    const bloque = document.getElementById('ubicacion-evento');
    if (!document.getElementById('mapa-detalle')) return;
    function dibujar() {
        if (!bloque.open || !bloque.isConnected) return;
        if (mapaDetalle) return mapaDetalle.ajustar();
        const punto = [Number(e.lat), Number(e.lng)];
        const [, ico, color] = gruposMapa[grupoMapa(e)];
        const recorrido = e.recorrido?.length >= 2 ? e.recorrido : [];
        mapaDetalle = mapaIncrustado('mapa-detalle', punto, 15, (base) => {
            const pin = document.createElement('div');
            pin.className = 'iv-map-pin';
            pin.setAttribute('role', 'img');
            pin.setAttribute('aria-label', e.titulo);
            pin.style.setProperty('--pin', color);
            pin.innerHTML = `<span class="iv-map-dot">${icono(ico)}</span>`;
            base.pin(punto, pin);
            if (!recorrido.length) return () => base.ver(punto, 15);
            base.recorridos([{ puntos: recorrido, color }]);
            const encuadrar = () => base.encuadrar([punto, ...recorrido]);
            encuadrar();
            return encuadrar;
        });
    }
    bloque.addEventListener('toggle', dibujar);
    dibujar();
}

// Antes de expandir, limitar el lateral al espacio restante de la ficha.
// Así el borde inferior de la grilla no empuja el panel hacia arriba al crecer.
function prepararLateral(elemento) {
    const lateral = elemento.closest('.iv-detail-side');
    if (!lateral || getComputedStyle(lateral).position !== 'sticky') return null;
    const limite = lateral.parentElement.getBoundingClientRect().bottom;
    lateral.style.setProperty('--alto-lateral', limite - lateral.getBoundingClientRect().top + 'px');
    return lateral;
}

function navegarDetalle(ev) {
    const resumen = ev.target.closest('summary');
    if (resumen) {
        if (!resumen.parentElement.open) prepararLateral(resumen);
        return;
    }
    const boton = ev.target.closest('[data-destino],[data-panel],[data-ficha]');
    if (!boton) return;
    if (boton.dataset.ficha === 'confirmar') {
        if (!necesitaCuenta())
            modal(`<h2 class="iv-section-title">¿Ya estás en el evento?</h2>
            <p class="iv-muted">Usamos tu ubicación para comprobar que estás a menos de ${Number(eventoActual.radio_m)} m. No guardamos tu ubicación exacta.</p>
            <button class="iv-btn w-full" data-accion="asistencia">${icono('ubicacion')}Usar mi ubicación</button>`);
        return;
    }
    const destino = boton.dataset.panel || boton.dataset.destino;
    let seccion = document.getElementById(destino);
    if (seccion.hasAttribute('data-contenido-panel')) {
        contenido
            .querySelectorAll('[data-panel]')
            .forEach((b) => b.setAttribute('aria-pressed', b.dataset.panel === destino));
        contenido.querySelectorAll('[data-contenido-panel]').forEach((p) => (p.hidden = p.id !== destino));
        if (boton.dataset.panel) return;
        seccion = document.getElementById('comunidad-evento');
        seccion.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    } else {
        const lateral = prepararLateral(seccion);
        seccion.open = true;
        seccion.querySelector('summary').focus({ preventScroll: true });
        if (lateral) {
            const limites = lateral.getBoundingClientRect();
            const bloque = seccion.getBoundingClientRect();
            const exceso = bloque.bottom - limites.bottom;
            if (exceso > 0) lateral.scrollBy({ top: Math.min(exceso, bloque.top - limites.top) });
            return;
        }
    }
    seccion.scrollIntoView({ block: 'start' });
}

let observadorRelacionados;
function mostrarDetalle(d) {
    const e = d.evento,
        terminado = estadoDetalle(e) === 'Finalizado';
    const activa =
        contenido.querySelector('[data-panel][aria-pressed=true]')?.dataset.panel ||
        (terminado ? 'fotos' : 'comentarios');
    const desplegados = new Map([...contenido.querySelectorAll('details[id]')].map((b) => [b.id, b.open]));
    const desplazamiento = document.getElementById('relacionados')?.scrollLeft || 0;
    const lateralAnterior = contenido.querySelector('.iv-detail-side');
    const posicionLateral = lateralAnterior?.scrollTop;
    observadorRelacionados?.disconnect();
    eventos = d.relacionados;
    const comunidad = comunidadDetalle(d, activa);
    contenido.innerHTML = `<div class="iv-detail">
        ${portadaDetalle(e)}
        <aside class="iv-detail-side">
            <div class="iv-detail-summary">
                ${resumenDetalle(e)}
                ${accionesDetalle(e)}
            </div>
            ${organizadorDetalle(d)}
            ${accesoDetalle(e)}
            ${gestionDetalle(e)}
            ${opcionesDetalle(d)}
        </aside>
        <div class="grid min-w-0 gap-4">
            ${terminado ? comunidad : ''}
            ${descripcionDetalle(e)}
            ${ubicacionDetalle(e)}
            ${terminado ? '' : comunidad}
        </div>
    </div>${sugerenciasDetalle(d.relacionados)}`;
    contenido.querySelectorAll('details[id]').forEach((b) => {
        if (desplegados.has(b.id)) b.open = desplegados.get(b.id);
    });
    if (lateralAnterior) {
        const lateral = contenido.querySelector('.iv-detail-side');
        lateral.style.setProperty(
            '--alto-lateral',
            lateralAnterior.style.getPropertyValue('--alto-lateral')
        );
        lateral.scrollTop = posicionLateral;
    }
    contenido.addEventListener('click', navegarDetalle);
    if (typeof prepararRetorno === 'function') prepararRetorno();
    observadorRelacionados = configurarSugerencias(desplazamiento);
    mapaDeFicha(e);
}

function comentariosDetalle(d) {
    return `<form data-form="comentar" class="mb-5 flex items-end gap-2">
        <label class="iv-label min-w-0 flex-1">Tu comentario<textarea class="iv-input" name="texto" rows="2" maxlength="1000" placeholder="${d.evento.pasado ? '¿Cómo estuvo el evento?' : '¿Quién se suma a este plan?'}" required></textarea></label>
        <button class="iv-btn">Enviar</button>
        </form>
        <div class="space-y-4">${
            d.comentarios
                .map(
                    (c) => `
        <article id="comentario-${c.id}" class="border-t border-slate-200 pt-4 dark:border-iv-line target:rounded-xl target:bg-violet-500/10 target:p-4">
        <div class="flex items-center justify-between">
        <a class="text-sm font-bold no-underline" href="${ruta('usuario', c.id_usuario)}">${seguro(c.username)}</a>
        <button class="border-0 bg-transparent text-xs text-slate-600 dark:text-iv-muted" data-accion="reportar" data-id="${c.id}" data-tipo="comentario">Reportar</button></div>
        <p class="iv-muted mt-1 text-xs">${seguro(c.fecha)}</p>
        <p class="mb-0 whitespace-pre-line break-words text-sm">${seguro(c.texto)}</p></article>`
                )
                .join('') || '<p class="iv-muted">Sé la primera persona en iniciar la conversación.</p>'
        }</div>`;
}

function fotosDetalle(d) {
    const e = d.evento;
    return `<div class="mb-5 grid grid-cols-2 gap-3">${
        d.fotos
            .map(
                (f) => `
        <figure class="m-0 min-w-0">
        <a href="${imagenSegura(f.imagen)}" target="_blank" rel="noopener"><img class="h-40 w-full rounded-xl object-cover" loading="lazy" src="${imagenSegura(f.imagen)}" alt="${seguro(f.descripcion || 'Foto del evento')}"></a><figcaption class="iv-muted mt-2 break-words text-xs">${seguro(f.descripcion)} · ${seguro(f.username)}</figcaption>
        <button class="iv-chip mt-2 text-xs" data-accion="reportar" data-id="${f.id}" data-tipo="foto">Reportar</button>${
            e.permisos?.includes('fotos') || Number(f.id_usuario) === sesion.usuario?.id
                ? `
        <button class="iv-chip mt-2 text-xs" data-accion="ocultar-foto" data-id="${f.id}">Ocultar foto</button>`
                : ''
        }</figure>`
            )
            .join('') || '<p class="iv-muted col-span-2">Los recuerdos de este evento aparecerán acá.</p>'
    }</div>
        <form data-form="foto" class="space-y-3">
        <label class="iv-label">Compartí una foto (JPG, PNG o WebP, hasta 5 MB)<input class="iv-input" type="file" name="foto" accept="image/jpeg,image/png,image/webp" required></label>
        <label class="iv-label">Descripción<input class="iv-input" name="descripcion" maxlength="180" placeholder="Un recuerdo para compartir"></label>
        <button class="iv-btn">${icono('foto')} Subir foto</button>
        </form>`;
}

function gestionDetalle(e) {
    const p = e.permisos || [];
    if (!p.length) return '';
    const enlace = (permiso, seccion, iconoEnlace, titulo) =>
        p.includes(permiso)
            ? `<a class="iv-btn-light" href="${ruta(seccion, e.id_evento)}">${icono(iconoEnlace, 'size-4')}${titulo}</a>`
            : '';
    const opciones = [
        enlace('editar', 'editar-evento', 'lapiz', 'Editar'),
        p.includes('editar') && ['Administrador', 'Organizador'].includes(sesion.usuario.rol)
            ? '<button class="iv-btn-light" data-accion="duplicar">Duplicar</button>'
            : '',
        enlace('equipo', 'colaboradores', 'comunidad', 'Colaboradores'),
        enlace('cupones', 'cupones', 'entrada', 'Cupones y descuentos'),
        enlace('estadisticas', 'estadisticas', 'grafico', 'Estadísticas'),
        enlace('acceso', 'control-acceso', 'comunidad', 'Asistentes y acceso'),
        p.includes('equipo')
            ? `<button class="iv-btn-light" data-accion="cancelar">${Number(e.cancelado) ? 'Reactivar' : 'Cancelar evento'}</button>`
            : '',
    ].join('');
    return opciones
        ? bloqueDetalle(
              'gestion-evento',
              'ajustes',
              'Gestionar evento',
              `<div class="flex flex-wrap gap-2">${opciones}</div>
        ${e.visibilidad === 'privado' && e.codigo ? `<p class="iv-muted mt-4 break-all">Código de invitación: <strong>${seguro(e.codigo)}</strong></p>` : ''}`
          )
        : '';
}

function opcionesDetalle(d) {
    const e = d.evento;
    return bloqueDetalle(
        'opciones-evento',
        'mas',
        'Más opciones',
        `
        ${sesion.usuario ? `${d.listas.length ? `<label class="iv-label">Guardar en una lista<select class="iv-input" data-select="lista-evento"><option value="">Seleccionar lista…</option>${d.listas.map((l) => `<option value="${l.id}">${seguro(l.nombre)}</option>`).join('')}</select></label>` : `<a class="iv-muted mt-4 block" href="${ruta('favoritos')}">Crear una lista de planes</a>`}${d.grupos.length ? `<label class="iv-label mt-4">Compartir con mi grupo<select class="iv-input" data-select="grupo-evento"><option value="">Seleccionar grupo…</option>${d.grupos.map((g) => `<option value="${g.id}">${seguro(g.nombre)}</option>`).join('')}</select></label>` : ''}` : ''}
        <button class="iv-btn-light mt-3 w-full" data-accion="reportar" data-id="${e.id_evento}" data-tipo="evento">Reportar evento</button>`
    );
}

async function detalleEvento() {
    const d = await api('evento', parametros.get('id'));
    // Conservar borradores si cambia una valoración o la participación mientras se escribe.
    const borradores = [...contenido.querySelectorAll('form[data-form]')].map((form) => ({
        accion: form.dataset.form,
        valores: [...form.elements]
            .filter((el) => el.name && el.type !== 'file')
            .map((el) => [el.name, el.value]),
        archivos: [...form.querySelectorAll('input[type=file]')].filter((el) => el.files.length),
    }));
    if (mapaDetalle) {
        mapaDetalle.destruir();
        mapaDetalle = null;
    }
    eventoActual = d.evento;
    listasActuales = d.listas;
    gruposActuales = d.grupos;
    mostrarDetalle(d);
    borradores.forEach((b) => {
        const form = contenido.querySelector(`form[data-form="${b.accion}"]`);
        if (!form) return;
        b.valores.forEach(([nombre, valor]) => {
            if (form.elements[nombre]) form.elements[nombre].value = valor;
        });
        b.archivos.forEach((input) => form.elements[input.name]?.replaceWith(input));
    });
}
