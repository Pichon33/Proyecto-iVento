'use strict';

function resumenEstadisticas(d) {
    const estrellas = [5, 4, 3, 2, 1].map((n) => [n, Number(d.puntuaciones[n] || 0)]);
    const votos = estrellas.reduce((s, [, cantidad]) => s + cantidad, 0);
    const promedio = votos ? estrellas.reduce((s, [n, cantidad]) => s + n * cantidad, 0) / votos : null;
    const respuestas = Object.fromEntries(d.participacion.map((r) => [r.estado, Number(r.cantidad)]));
    const emitidas = Number(d.entradas.cantidad),
        validadas = Number(d.entradas.validadas);
    const porcentaje = emitidas ? (100 * validadas) / emitidas : null;
    const usos = d.cupones.reduce((s, c) => s + Number(c.usos), 0);
    const ahorro = d.cupones.reduce((s, c) => s + Number(c.ahorro || 0), 0);
    const anteriores = usos - d.cupones.reduce((s, c) => s + Number(c.registrados || 0), 0);
    return {
        votos,
        estrellas,
        promedio,
        emitidas,
        validadas,
        porcentaje,
        usos,
        ahorro,
        anteriores,
        anotados: respuestas.voy || 0,
        espera: respuestas.espera || 0,
        interesados: respuestas.interesa || 0,
    };
}
const cantidadInforme = (n, singular, plural) => Number(n) + ' ' + (Number(n) === 1 ? singular : plural);
const numeroInforme = (n, min = 0) =>
    Number(n).toLocaleString('es-UY', {
        minimumFractionDigits: min,
        maximumFractionDigits: Math.max(1, min),
    });
const tasaInforme = (n) => (n === null ? '—' : numeroInforme(n) + '%');
const fechaInforme = (dia) => dia.split('-').reverse().join('/');
const notaInforme = (r) => (r.promedio === null ? '—' : numeroInforme(r.promedio, 1));
const metricasInforme = { visitas: 'Visitas', emisiones: 'Entradas', ingresos: 'Ingresos' };

function actividadEstadisticas(d, dias) {
    const { visitas, emisiones, ingresos } = d.actividad;
    const fin = d.hoy;
    const iso = (t) => new Date(t).toISOString().slice(0, 10);
    const fecha = (dia) => Date.parse(dia + 'T00:00:00Z');
    const principio = dias
        ? iso(fecha(fin) - (dias - 1) * 86400000)
        : [Object.keys(visitas)[0], Object.keys(emisiones)[0], ingresos[0]?.dia, fin]
              .filter(Boolean)
              .sort()[0];
    const horas = Array(24).fill(0);
    const diario = new Map();
    for (let t = fecha(principio); t <= fecha(fin); t += 86400000) {
        const dia = iso(t);
        diario.set(dia, {
            dia,
            visitas: Number(visitas[dia] || 0),
            emisiones: Number(emisiones[dia] || 0),
            ingresos: 0,
        });
    }
    for (const i of ingresos) {
        if (!diario.has(i.dia)) continue;
        diario.get(i.dia).ingresos += Number(i.cantidad);
        horas[Number(i.hora)] += Number(i.cantidad);
    }
    const fechas = [...diario.values()];
    // Agrupar períodos largos solo para dibujar. El CSV conserva el detalle por día.
    const mensual = fechas.length > 90;
    const bloques = new Map();
    for (const fila of fechas) {
        const clave = mensual ? fila.dia.slice(0, 7) : fila.dia;
        if (!bloques.has(clave))
            bloques.set(clave, {
                etiqueta: mensual ? fechaInforme(clave) : fechaInforme(fila.dia),
                visitas: 0,
                emisiones: 0,
            });
        const b = bloques.get(clave);
        b.visitas += fila.visitas;
        b.emisiones += fila.emisiones;
    }
    const series = {};
    for (const k of ['visitas', 'emisiones'])
        series[k] = [...bloques.values()].map((b) => ({ etiqueta: b.etiqueta, n: b[k] }));
    series.ingresos = horas.map((n, h) => ({ etiqueta: String(h).padStart(2, '0') + ':00', n }));
    return { principio, fin, fechas, series, mensual };
}
function consejosEstadisticas(d, r) {
    const lineas = [];
    const picos = Object.entries(d.actividad.visitas).sort((a, b) => b[1] - a[1]);
    if (picos.length) {
        const [dia, n] = picos[0];
        const fecha = new Date(dia + 'T12:00:00').toLocaleDateString('es-UY', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        });
        lineas.push(
            'El ' +
                fecha +
                ' registraste ' +
                n +
                (Number(n) === 1 ? ' visita' : ' visitas') +
                (picos.length > 1 ? ', el máximo diario del evento.' : '.')
        );
    }
    if (r.emitidas && (r.validadas || d.evento.pasado))
        lineas.push(
            'Asistencia con entrada del ' +
                tasaInforme(r.porcentaje) +
                ' (' +
                r.validadas +
                ' de ' +
                r.emitidas +
                ').'
        );
    else if (r.espera)
        lineas.push(
            'Hay ' +
                r.espera +
                (r.espera === 1 ? ' persona' : ' personas') +
                ' en espera. Revisá el cupo del evento.'
        );
    if (r.votos)
        lineas.push(
            'La valoración media es de ' +
                notaInforme(r) +
                ' sobre 5 con ' +
                r.votos +
                (r.votos === 1 ? ' opinión.' : ' opiniones.')
        );
    if (!lineas.length)
        lineas.push(
            'Cuando haya visitas, ingresos o valoraciones, te voy a mostrar lo más destacado del evento.'
        );
    return lineas;
}
function valoracionesInforme(r) {
    return `<div class="iv-ins-rating"><strong>${notaInforme(r)}</strong><div>
        <div class="iv-ins-stars" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => icono('estrella', 'size-4 ' + (n <= Math.round(r.promedio) ? 'fill-current' : ''))).join('')}</div>
        <small>${r.votos ? r.votos + (r.votos === 1 ? ' valoración' : ' valoraciones') : 'Sin valoraciones'}</small></div></div>
        ${r.estrellas
            .map(
                ([
                    n,
                    v,
                ]) => `<div class="iv-ins-bar"><span>${n} ${icono('estrella', 'size-3.5 fill-current')}</span>
        <progress max="${r.votos || 1}" value="${v}" aria-label="${v} de ${n} estrellas"></progress><span>${r.votos ? Math.round((100 * v) / r.votos) : 0}%</span><small>${v}</small></div>`
            )
            .join('')}`;
}
function rendimientoInforme(d, r) {
    const filas = [
        ['Visitas registradas', d.visitas],
        ['Personas anotadas', r.anotados],
        ['En espera', r.espera],
        ['Entradas emitidas', r.emitidas],
        ['Entradas validadas', r.validadas],
    ];
    return `<dl>${filas.map(([t, v]) => `<div><dt>${t}</dt><dd>${numeroInforme(v)}</dd></div>`).join('')}</dl>
        <div class="iv-ins-rate"><div>Asistencia con entrada<strong>${tasaInforme(r.porcentaje)}</strong></div>
        <progress max="${r.emitidas || 1}" value="${r.validadas}" aria-label="Entradas validadas sobre emitidas"></progress>
        <small>${r.emitidas ? 'Entradas validadas sobre el total emitido.' : 'El porcentaje se calcula al emitir entradas.'}</small></div>
        <p class="iv-muted">Marcar «Voy» y sacar una entrada son acciones independientes.</p>`;
}
function cuponesInforme(d, r) {
    const masUsado = d.cupones[0];
    return `<p class="iv-ins-amount">Importe de demostración <strong>$ ${numeroInforme(d.entradas.importe, 2)} UYU</strong></p>
        <small>Es una simulación. No se realizaron cobros.</small>
        <p><strong>Descuentos registrados · $ ${numeroInforme(r.ahorro, 2)} UYU</strong></p>
        ${r.anteriores ? `<small>${cantidadInforme(r.anteriores, 'uso anterior sin importe registrado', 'usos anteriores sin importe registrado')}.</small>` : ''}
        ${r.usos ? `<p>Mayor uso · <strong>${seguro(masUsado.codigo)}</strong> (${cantidadInforme(masUsado.usos, 'canje', 'canjes')})</p>` : ''}
        ${d.evento.permisos?.includes('cupones') ? `<a class="iv-btn-light mt-3 w-full" href="${ruta('cupones', d.evento.id_evento)}">Gestionar cupones ${icono('flecha', 'size-4')}</a>` : ''}
        ${
            d.cupones
                .map((c) => {
                    const tono = {
                        Activo: 'resuelto',
                        Pausado: 'revisando',
                        Vencido: 'descartado',
                        Agotado: 'abierto',
                    }[c.estado];
                    return `<div class="iv-ins-coupon"><div><strong>${seguro(c.codigo)} · ${Number(c.descuento)}% de descuento</strong>
                <span class="iv-mod-status" data-tono="${tono}">${seguro(c.estado)}</span></div>
                <p>${Number(c.usos)} ${Number(c.usos) === 1 ? 'uso' : 'usos'}${c.max_usos ? ' de ' + Number(c.max_usos) + (c.estado === 'Vencido' ? '' : ' · ' + cantidadInforme(Math.max(0, c.max_usos - c.usos), 'restante', 'restantes')) : ' · Sin límite'}</p>
                <p>${c.max_usos ? numeroInforme(c.utilizacion) + '% utilizado · ' : ''}${Number(c.registrados) ? '$ ' + numeroInforme(c.ahorro, 2) + ' UYU de ahorro' : 'Sin descuentos registrados'}</p>
                <small>${c.vence ? (c.estado === 'Vencido' ? 'Venció' : 'Vence') + ' el ' + fechaInforme(c.vence.slice(0, 10)) + ' · ' + seguro(c.vence.slice(11, 16)) : 'Sin vencimiento'}</small></div>`;
                })
                .join('') || '<p class="iv-muted">Todavía no se crearon cupones.</p>'
        }`;
}
function opinionesInforme(d) {
    return `${d.comentarios.map((c) => `<div class="iv-ins-opinion"><strong>${seguro(c.username)}</strong> <small>${fechaBonita(c.fecha)}</small><p>${seguro(c.texto)}</p></div>`).join('')}
        ${d.fotos.length ? `<div class="iv-ins-photos">${d.fotos.map((f) => `<button data-foto-informe="${Number(f.id)}" aria-label="Ampliar foto"><img loading="lazy" src="${ruta('api', f.id)}&accion=foto-evento" alt="${seguro(f.descripcion || 'Foto del evento')}"></button>`).join('')}</div>` : ''}
        ${!d.fotos.length && !d.comentarios.length ? '<p class="iv-muted">Todavía no hay comentarios ni fotos para mostrar.</p>' : ''}`;
}

// Escala vertical común para las barras, la línea y el indicador de selección.
function graficoInforme(zona, actividad, metrica) {
    const serie = actividad.series[metrica],
        horas = metrica === 'ingresos';
    const total = serie.reduce((s, v) => s + v.n, 0);
    const pico = serie.reduce((i, v, j) => (v.n > serie[i].n ? j : i), 0);
    const techo = Math.max(2, Math.ceil(serie[pico].n / 2) * 2);
    const x = (i) => (100 * (i + 0.5)) / serie.length;
    const y = (n) => 100 - (98 * n) / techo;
    const puntos = serie.map((v, i) => x(i) + ',' + y(v.n)).join(' ');
    const barras = horas || serie.length === 1;
    const etiqueta = horas ? 'por hora' : actividad.mensual ? 'por mes' : 'por día';
    zona.innerHTML = `<div class="iv-ins-chart-top"><span>${numeroInforme(total)} · ${metricasInforme[metrica]} ${etiqueta}</span><output></output></div>
        <div class="iv-ins-plot">
            <div class="iv-ins-y"><span>${numeroInforme(techo)}</span><span>${numeroInforme(techo / 2)}</span><span>0</span></div>
            <div class="iv-ins-graph">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <defs><linearGradient id="iv-linea" gradientUnits="userSpaceOnUse" x1="0" x2="100"><stop stop-color="#09b6df"/><stop offset="1" stop-color="#9553ff"/></linearGradient>
                    <linearGradient id="iv-sombra" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7561ff" stop-opacity=".38"/><stop offset="1" stop-color="#7561ff" stop-opacity=".03"/></linearGradient></defs>
                    ${
                        barras
                            ? serie
                                  .map((v, i) => {
                                      const ancho = Math.min(12, 68 / serie.length);
                                      return `<rect x="${x(i) - ancho / 2}" y="${y(v.n)}" width="${ancho}" height="${100 - y(v.n)}" rx=".7" fill="url(#iv-linea)"/>`;
                                  })
                                  .join('')
                            : `<polygon points="${x(0)},100 ${puntos} ${x(serie.length - 1)},100" fill="url(#iv-sombra)"/>
                    <polyline points="${puntos}" fill="none" stroke="url(#iv-linea)" stroke-linecap="round" stroke-linejoin="round" stroke-width="3" vector-effect="non-scaling-stroke"/>`
                    }
                </svg>
                <div class="iv-ins-cursor"><i></i></div>
                <input type="range" aria-label="Explorar ${metricasInforme[metrica].toLowerCase()} ${etiqueta}" min="0" max="${serie.length - 1}" value="${pico}">
            </div>
        </div><div class="iv-ins-axis">${[...new Set([0, Math.floor(serie.length / 2), serie.length - 1])].map((i) => `<span>${serie[i].etiqueta}</span>`).join('')}</div>
        <small>${total ? 'Tocá el gráfico o usá las flechas para consultar valores.' : 'No hay registros en este período.'}</small>`;
    const control = zona.querySelector('input'),
        cursor = zona.querySelector('.iv-ins-cursor');
    function seleccionar(i) {
        const v = serie[i];
        control.value = i;
        const texto = v.etiqueta + ' · ' + numeroInforme(v.n);
        control.setAttribute('aria-valuetext', texto);
        zona.querySelector('output').textContent = texto;
        cursor.style.left = x(i) + '%';
        cursor.firstElementChild.style.top = y(v.n) + '%';
    }
    control.oninput = () => seleccionar(Number(control.value));
    control.onpointermove = (ev) => {
        if (ev.pointerType !== 'mouse' || ev.buttons) return;
        const rect = control.getBoundingClientRect();
        seleccionar(
            Math.max(
                0,
                Math.min(
                    serie.length - 1,
                    Math.floor(((ev.clientX - rect.left) / rect.width) * serie.length)
                )
            )
        );
    };
    seleccionar(pico);
}

async function estadisticasEvento() {
    const id = parametros.get('id');
    const d = await api('estadisticas', id);
    const r = resumenEstadisticas(d),
        e = d.evento;
    const estado = e.cancelado
        ? 'Cancelado'
        : e.estado !== 'Aprobado'
          ? e.estado
          : e.pasado
            ? 'Finalizado'
            : 'Publicado';
    const datos = [
        [
            'Visitas',
            numeroInforme(d.visitas),
            'ojo',
            'revisando',
            'Se cuenta una visita por sesión y día. Una misma persona puede sumar visitas en distintos días.',
        ],
        [
            'Guardados',
            numeroInforme(d.guardados),
            'corazon',
            'rechazada',
            'Cuentas que tienen este evento en Guardados. Si alguien lo quita, el total baja. Además, ' +
                cantidadInforme(r.interesados, 'persona marcó', 'personas marcaron') +
                ' «Me interesa».',
        ],
        [
            'Entradas',
            numeroInforme(r.emitidas),
            'entrada',
            'resuelto',
            cantidadInforme(r.validadas, 'validada', 'validadas') +
                ' · ' +
                (r.emitidas - r.validadas) +
                ' sin validar · ' +
                cantidadInforme(d.entradas.gratis, 'gratuita', 'gratuitas') +
                '.',
        ],
        [
            'Valoración',
            notaInforme(r),
            'estrella',
            'abierto',
            r.votos
                ? 'Promedio de ' +
                  r.votos +
                  ' ' +
                  (r.votos === 1 ? 'valoración' : 'valoraciones') +
                  ' sobre 5 estrellas.'
                : 'Todavía no hay valoraciones.',
        ],
    ];
    const titulo = (icon, texto) => `<h2>${icono(icon)}${texto}</h2>`;
    contenido.innerHTML = `<header class="iv-mod-heading"><a class="iv-icon" data-volver href="${ruta('publicaciones')}" aria-label="Volver a Mis publicaciones">${icono('volver')}</a>
        <div><h1>Estadísticas del evento</h1><p class="iv-muted">Totales al ${fechaInforme(d.hoy)} · Uruguay</p></div>
        <div class="iv-ins-exports"><button class="iv-btn-light" data-informe="csv">${icono('descargar', 'size-4')} CSV</button>
            <button class="iv-btn" data-informe="pdf">${icono('descargar', 'size-4')} Descargar PDF</button></div></header>
        <section class="iv-gate-event iv-panel"><div><div class="iv-gate-cover">${portada(e)}</div><div>
            <span class="iv-mod-status" data-tono="${estado === 'Publicado' ? 'resuelto' : 'descartado'}">${seguro(estado)}</span>
            <h2>${seguro(e.titulo)}</h2>
            <p>${icono('calendario', 'size-4')} ${fechaBonita(e.fecha)} ${seguro(e.fecha.slice(0, 4))} · ${seguro(e.hora.slice(0, 5))}</p>
            <p>${icono('pin', 'size-4')} ${seguro([e.nombre_lugar, e.ciudad].filter(Boolean).join(' · '))}</p></div></div>
            <a class="iv-btn-light" href="${ruta('evento', id)}">Ver evento ${icono('flecha', 'size-4')}</a></section>
        <div class="iv-mod-counts">${datos.map(([nombre, n, i, tono], k) => `<button data-tono="${tono}" aria-expanded="false" aria-controls="detalle-indicador" data-indicador="${k}"><span>${icono(i)}</span><strong>${n}</strong><small>${nombre}</small></button>`).join('')}</div>
        <div id="detalle-indicador" class="iv-panel" hidden></div>
        <div class="iv-ins-layout">
            <section class="iv-panel iv-ins-activity">
                <div class="iv-ins-head">${titulo('grafico', 'Actividad')}
                    <select id="periodo-informe" class="iv-input" aria-label="Período del gráfico">
                        <option value="7">7 días</option><option value="30">30 días</option><option value="0" selected>Todo el período</option></select>
                </div>
                <div class="iv-mod-tabs">${Object.entries(metricasInforme)
                    .map(([k, v]) => `<button data-grafico="${k}">${v}</button>`)
                    .join('')}</div>
                <div id="grafico-evento"></div>
            </section>
            <section class="iv-panel">${titulo('comunidad', 'Rendimiento')}${rendimientoInforme(d, r)}</section>
            <section class="iv-panel iv-ins-bruno"><img src="public/img/bruno.webp" alt="" width="96" height="96">
                <div>${titulo('brujula', 'El resumen de Bruno')}${consejosEstadisticas(d, r)
                    .map((t) => `<p>${seguro(t)}</p>`)
                    .join('')}</div></section>
            <section class="iv-panel" id="notas-evento">${titulo('estrella', 'Valoraciones')}${valoracionesInforme(r)}</section>
            <details class="iv-panel" open><summary>${icono('entrada')} Cupones (${d.cupones.length}) ${icono('flecha', 'size-4 ml-auto')}</summary>
                ${cuponesInforme(d, r)}</details>
            <details class="iv-panel iv-ins-community" ${d.comentarios.length || d.fotos.length ? 'open' : ''}><summary>${icono('comentario')} Últimos comentarios y fotos ${icono('flecha', 'size-4 ml-auto')}</summary>
                ${opinionesInforme(d)}</details>
        </div>`;
    const volver = contenido.querySelector('[data-volver]');
    const anterior = document.referrer ? new URL(document.referrer) : null;
    if (
        anterior?.origin === location.origin &&
        anterior.searchParams.get('ruta') === 'evento' &&
        anterior.searchParams.get('id') === id
    ) {
        volver.href = ruta('evento', id);
        volver.setAttribute('aria-label', 'Volver al evento');
    } else if (typeof prepararRetorno === 'function') prepararRetorno();
    const detalle = document.getElementById('detalle-indicador'),
        periodo = document.getElementById('periodo-informe');
    const indicadores = contenido.querySelectorAll('[data-indicador]'),
        pestanas = contenido.querySelectorAll('[data-grafico]');
    let metrica = 'visitas',
        actividad;
    function graficar(k) {
        metrica = k;
        for (const b of pestanas) b.setAttribute('aria-pressed', String(b.dataset.grafico === k));
        graficoInforme(document.getElementById('grafico-evento'), actividad, k);
    }
    periodo.onchange = () => {
        actividad = actividadEstadisticas(d, Number(periodo.value));
        graficar(metrica);
    };
    periodo.onchange();
    for (const b of pestanas) b.onclick = () => graficar(b.dataset.grafico);
    for (const b of indicadores)
        b.onclick = () => {
            const abrir = b.getAttribute('aria-expanded') !== 'true';
            for (const otro of indicadores) otro.setAttribute('aria-expanded', String(abrir && otro === b));
            detalle.hidden = !abrir;
            if (!abrir) return;
            const i = Number(b.dataset.indicador);
            if (i === 0 || i === 2) graficar(i === 0 ? 'visitas' : 'emisiones');
            detalle.innerHTML = `<span>${seguro(datos[i][4])}</span>${i === 2 && e.permisos.includes('acceso') ? `<a class="iv-btn-light" href="${ruta('control-acceso', id)}">Asistentes y acceso</a>` : i === 3 ? '<a class="iv-btn-light" href="#notas-evento">Ver distribución</a>' : ''}`;
        };
    for (const b of contenido.querySelectorAll('[data-foto-informe]'))
        b.onclick = () => {
            const foto = d.fotos.find((f) => String(f.id) === b.dataset.fotoInforme);
            modal(
                `<img class="w-full rounded-xl object-contain max-h-[65dvh]" src="${ruta('api', foto.id)}&accion=foto-evento" alt="Foto del evento"><p class="iv-muted break-words">${seguro(foto.descripcion)}</p>`
            );
        };
    for (const b of contenido.querySelectorAll('[data-informe]'))
        b.onclick = async () => {
            b.disabled = true;
            try {
                await descargarInforme(b.dataset.informe, d, r, actividad);
            } catch {
                aviso('No se pudo generar el informe. Volvé a intentar.');
            } finally {
                b.disabled = false;
            }
        };
}
