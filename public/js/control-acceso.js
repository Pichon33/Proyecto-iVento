'use strict';

const filtrosPuerta = {
    anotados: ['Anotados', 'comunidad', 'resuelto', (p) => p.participacion === 'voy'],
    entradas: ['Entradas', 'entrada', 'violeta', (p) => Boolean(p.entrada)],
    ingresos: ['Ingresaron', 'check', 'revisando', (p) => Boolean(p.ingreso)],
    espera: ['En espera', 'reloj', 'abierto', (p) => p.participacion === 'espera'],
    pendientes: ['Por validar', 'entrada', 'abierto', (p) => p.entrada && !p.ingreso],
};
function filtrarPuerta(personas, filtro, busqueda, orden) {
    const normalizar = (v) =>
        v
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    const q = normalizar(busqueda);
    const lista = personas.filter(
        (p) => (!filtro || filtrosPuerta[filtro][3](p)) && (!q || normalizar(p.username).includes(q))
    );
    const porNombre = (a, b) => a.username.localeCompare(b.username, 'es', { sensitivity: 'base' });
    return lista.sort(
        orden === 'hora'
            ? (a, b) =>
                  (b.ingreso || '').localeCompare(a.ingreso || '') ||
                  Number(b.entrada) - Number(a.entrada) ||
                  porNombre(a, b)
            : porNombre
    );
}
function fechaPuerta(fecha) {
    return fecha ? fechaBonita(fecha) + ' · ' + fecha.slice(11, 19) : '—';
}
function estadoPuerta(e) {
    if (e.cancelado) return 'Cancelado';
    if (e.estado !== 'Aprobado') return e.estado;
    return e.pasado ? 'Finalizado' : '';
}
function ocupacionPuerta(emitidas, cupo) {
    emitidas = Number(emitidas);
    cupo = Number(cupo);
    if (!cupo) {
        const texto = emitidas === 1 ? '1 entrada emitida' : `${emitidas} entradas emitidas`;
        return `<strong>${texto}</strong><span class="iv-muted">Sin límite de cupo</span>`;
    }
    const libres = cupo - emitidas;
    const disponibilidad = libres === 1 ? '1 disponible' : `${libres} disponibles`;
    const lugares = cupo === 1 ? 'lugar reservado' : 'lugares reservados';
    const n = emitidas >= cupo ? 100 : Math.min(99, Math.round((100 * emitidas) / cupo));
    const color = emitidas >= cupo ? 'lleno' : emitidas >= cupo * 0.85 ? 'alto' : 'normal';
    return `<strong>${emitidas} de ${cupo} ${lugares}</strong>
        <span>${n}%</span><progress data-nivel="${color}" aria-label="Cupo reservado" value="${emitidas}" max="${cupo}"></progress>
        <small>${libres <= 0 ? 'Cupo completo' : disponibilidad} · Según entradas emitidas</small>`;
}
function filaPuerta(p) {
    const participacion =
        { voy: 'Anotado', espera: 'En espera', interesa: 'Interesado' }[p.participacion] || 'Sin respuesta';
    const [estado, tono] = p.ingreso
        ? ['Validada', 'resuelto']
        : p.entrada
          ? ['Sin validar', 'abierto']
          : ['Sin entrada', 'descartado'];
    return `<tr><th scope="row"><div>${avatar(p.username, p.avatar, 'size-9')}<span>${seguro(p.username)}</span></div></th>
        <td>${participacion}</td><td><span class="iv-mod-status" data-tono="${tono}">${estado}</span></td>
        <td>${p.ingreso ? `<span class="md:hidden">Ingreso · </span>${seguro(fechaPuerta(p.ingreso))}` : '<span class="max-md:hidden">—</span>'}</td></tr>`;
}
function historialPuerta(ingresos) {
    return ingresos.length
        ? ingresos
              .map(
                  (p) => `<div class="iv-pub-person"><strong>${seguro(p.username)}</strong>
        <time>${seguro(fechaPuerta(p.ingreso))}</time></div>`
              )
              .join('')
        : '<p class="iv-muted pb-3">Todavía no se validaron entradas.</p>';
}

async function controlAcceso() {
    const id = parametros.get('id');
    let datos = await api('control-acceso', id);
    let paginaLista = 1,
        version = 0,
        actualizando = false;
    const porPagina = 30;
    const panel = document.getElementById('modo-puerta');
    const buscar = (id) => document.getElementById(id);
    const csv = ruta('api', id) + '&accion=asistentes';
    const contadores = Object.entries(filtrosPuerta)
        .slice(0, 4)
        .map(
            ([key, [nombre, icon, tono]]) =>
                `<button data-cuenta="${key}" data-tono="${tono}"><span>${icono(icon)}</span><strong></strong><small>${nombre}</small></button>`
        )
        .join('');
    const opciones = Object.entries(filtrosPuerta)
        .map(([key, [nombre]]) => `<option value="${key}">${nombre}</option>`)
        .join('');
    contenido.innerHTML = `<header class="iv-mod-heading"><a class="iv-icon" data-volver href="${ruta('publicaciones')}" aria-label="Volver a Mis publicaciones">${icono('volver')}</a>
        <div><h1>Asistentes y acceso</h1><p class="iv-muted">Control de entradas del evento</p></div></header>
        <section class="iv-gate-event iv-panel"><div id="datos-evento-puerta"></div>
            <button class="iv-btn" id="abrir-puerta">${icono('camara')} Modo puerta</button>
        </section>
        <div class="iv-mod-counts">${contadores}</div>
        <div class="iv-gate-occupancy iv-panel" id="cupo-puerta"></div>
        <div class="iv-mod-total"><h2 id="total-puerta" aria-live="polite"></h2>
            <a class="iv-btn-light" href="${csv}">${icono('descargar', 'size-4')} Descargar CSV</a></div>
        <div class="iv-gate-tools">
            <input id="nombre-puerta" class="iv-input" type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre">
            <select class="iv-input" aria-label="Filtrar asistentes" id="filtro-puerta"><option value="">Todos</option>${opciones}</select>
            <select class="iv-input" aria-label="Ordenar asistentes" id="orden-puerta"><option value="nombre">Nombre A–Z</option><option value="hora">Últimos ingresos</option></select>
        </div>
        <div id="lista-puerta"></div>
        <div class="iv-mod-pages" id="paginas-puerta" hidden><button class="iv-btn-light" id="antes-puerta">Anterior</button><span></span>
            <button class="iv-btn-light" id="despues-puerta">Siguiente</button></div>
        <details class="iv-review-history"><summary>${icono('reloj')} Historial de ingresos ${icono('flecha', 'ml-auto size-4')}</summary>
            <div id="historial-puerta"></div></details>
        <div class="iv-gate-foot"><span class="iv-muted" role="status" id="estado-lista"></span><button class="iv-btn-light" id="actualizar-puerta">Actualizar</button></div>`;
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

    const filtro = buscar('filtro-puerta'),
        nombre = buscar('nombre-puerta'),
        orden = buscar('orden-puerta');
    const botones = contenido.querySelectorAll('[data-cuenta]');
    const paginas = buscar('paginas-puerta');
    const abrir = buscar('abrir-puerta');
    const puerta = prepararPuerta(panel, id, actualizar);
    function listar() {
        for (const b of botones) b.setAttribute('aria-pressed', String(filtro.value === b.dataset.cuenta));
        const lista = filtrarPuerta(datos.personas, filtro.value, nombre.value, orden.value);
        const total = Math.ceil(lista.length / porPagina);
        paginaLista = Math.max(1, Math.min(paginaLista, total));
        const inicio = (paginaLista - 1) * porPagina;
        buscar('total-puerta').textContent = 'Personas (' + lista.length + ')';
        paginas.hidden = total <= 1;
        paginas.querySelector('span').textContent = paginaLista + ' / ' + total;
        buscar('antes-puerta').disabled = paginaLista <= 1;
        buscar('despues-puerta').disabled = paginaLista >= total;
        buscar('lista-puerta').innerHTML = lista.length
            ? `<table class="iv-gate-table" aria-label="Asistentes del evento">
            <thead><tr><th>Persona</th><th>Participación</th><th>Entrada</th><th>Ingreso</th></tr></thead>
            <tbody>${lista
                .slice(inicio, inicio + porPagina)
                .map(filaPuerta)
                .join('')}</tbody></table>`
            : nombre.value || filtro.value
              ? `<div class="iv-empty">No hay coincidencias.<br><button class="iv-btn-light mt-3" id="limpiar-puerta">Limpiar filtros</button></div>`
              : vacio(
                    'Todavía no hay asistentes',
                    'Acá aparecerán las personas anotadas, en espera o con entrada.'
                );
    }
    function mostrar() {
        const { evento: e, personas } = datos;
        const bloqueo = estadoPuerta(e);
        abrir.disabled = Boolean(bloqueo);
        buscar('datos-evento-puerta').innerHTML = `<div class="iv-gate-cover">${portada(e)}</div><div>
            <span class="iv-mod-status" data-tono="${bloqueo ? 'descartado' : 'resuelto'}">${seguro(bloqueo || 'Publicado')}</span>
            <h2>${seguro(e.titulo)}</h2>
            <p>${icono('calendario', 'size-4')} ${fechaBonita(e.fecha)} ${seguro(e.fecha.slice(0, 4))} · ${seguro(e.hora.slice(0, 5))}</p>
            <p>${icono('pin', 'size-4')} ${seguro([e.nombre_lugar, e.ciudad].filter(Boolean).join(' · '))}</p></div>`;
        const ingresos = filtrarPuerta(personas, 'ingresos', '', 'hora');
        const emitidas = personas.filter(filtrosPuerta.entradas[3]).length;
        for (const b of botones)
            b.querySelector('strong').textContent = personas.filter(
                filtrosPuerta[b.dataset.cuenta][3]
            ).length;
        buscar('cupo-puerta').innerHTML = ocupacionPuerta(emitidas, e.cupo);
        buscar('historial-puerta').innerHTML = historialPuerta(ingresos);
        puerta.resumen(e, ingresos, emitidas);
        listar();
    }
    async function actualizar(titular = null) {
        if ((actualizando && !titular) || !abrir.isConnected) return;
        const peticion = ++version;
        actualizando = true;
        // Reflejar un ingreso confirmado aunque falle la actualización posterior.
        if (titular) {
            const p = datos.personas.find((p) => Number(p.id_usuario) === Number(titular.id_usuario));
            if (p) {
                p.ingreso = titular.ingreso;
                mostrar();
            }
        }
        try {
            const respuesta = await api('control-acceso', id);
            if (peticion !== version) return;
            const cambio = JSON.stringify(respuesta) !== JSON.stringify(datos);
            datos = respuesta;
            if (cambio) mostrar();
            buscar('estado-lista').textContent =
                'Actualizado a las ' + new Date().toLocaleTimeString('es-UY', { hour12: false });
            puerta.aviso('');
        } catch (err) {
            if (peticion !== version) return;
            if ([401, 403, 404].includes(err.status)) {
                panel.close();
                contenido.innerHTML = vacio('Acceso restringido', err.message);
                clearInterval(intervalo);
                return;
            }
            const mensaje = 'No se pudo actualizar la lista. Revisá tu conexión.';
            buscar('estado-lista').textContent = mensaje;
            puerta.aviso(mensaje);
        } finally {
            if (peticion === version) actualizando = false;
        }
    }
    const reiniciar = () => {
        paginaLista = 1;
        listar();
    };
    for (const b of botones)
        b.onclick = () => {
            filtro.value = filtro.value === b.dataset.cuenta ? '' : b.dataset.cuenta;
            reiniciar();
        };
    filtro.onchange = orden.onchange = nombre.oninput = reiniciar;
    buscar('lista-puerta').onclick = (ev) => {
        if (ev.target.id === 'limpiar-puerta') {
            nombre.value = filtro.value = '';
            reiniciar();
            nombre.focus();
        }
    };
    function mover(n) {
        paginaLista += n;
        listar();
        buscar('total-puerta').scrollIntoView({ block: 'start' });
    }
    buscar('antes-puerta').onclick = () => mover(-1);
    buscar('despues-puerta').onclick = () => mover(1);
    buscar('actualizar-puerta').onclick = () => actualizar();
    abrir.onclick = () => {
        puerta.abrir();
        actualizar();
    };
    mostrar();
    if (location.hash === '#puerta' && !abrir.disabled) puerta.abrir();
    const intervalo = setInterval(() => {
        if (!document.hidden && !datos.evento.pasado) actualizar();
    }, 30000);
    window.addEventListener('pageshow', (ev) => {
        if (ev.persisted) actualizar();
    });
}

// Mantener la cámara y la pantalla encendida solo por decisión de quien controla la puerta.
function prepararPuerta(panel, id, refrescar) {
    panel.innerHTML = `<header><h2 id="titulo-puerta">Modo puerta</h2>
        <button class="iv-icon" id="salir-puerta" aria-label="Cerrar modo puerta">${icono('cerrar')}</button></header>
        <div class="iv-review-body">
            <div class="iv-gate-summary"><strong id="nombre-evento"></strong><span id="contador-puerta"></span></div>
            <div class="iv-gate-reader" id="visor-puerta" hidden>
                <video playsinline muted autoplay aria-label="Cámara para leer entradas"></video>
                <div aria-hidden="true"></div>
            </div>
            <div class="iv-gate-result" id="resultado-puerta" role="status" aria-live="polite"></div>
            <div class="iv-gate-controls">
                <button class="iv-btn" id="camara-puerta">${icono('camara')} Activar cámara</button>
                <button class="iv-btn-light" id="manual-puerta" aria-expanded="false" aria-controls="codigo-puerta">${icono('codigos', 'size-4')} Ingresar código</button>
            </div>
            <form id="codigo-puerta" hidden>
                <label class="iv-label">Código de la entrada
                    <input class="iv-input mt-1" name="token" type="text" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="200" required placeholder="Escribí o pegá el código"></label>
                <button class="iv-btn w-full mt-2">Validar entrada</button>
            </form>
            <label class="iv-gate-wake" hidden><input type="checkbox" id="pantalla-puerta"> Mantener la pantalla encendida</label>
            <small id="estado-pantalla" role="status"></small>
            <small id="aviso-puerta" role="status"></small>
            <h3>Últimos ingresos</h3><div id="ultimos-puerta"></div>
        </div>`;
    const el = (id) => panel.querySelector('#' + id);
    const video = panel.querySelector('video'),
        visor = el('visor-puerta'),
        resultado = el('resultado-puerta');
    const camara = el('camara-puerta'),
        manual = el('manual-puerta'),
        form = el('codigo-puerta'),
        pantalla = el('pantalla-puerta');
    const canvas = document.createElement('canvas');
    let flujo,
        lector,
        timer,
        turno = 0,
        esperando = false,
        pausa = false,
        validando = false,
        cerrado = '',
        bloqueo;
    const admiteCamara = Boolean(
        window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.Worker
    );
    const admitePantalla = Boolean(navigator.wakeLock?.request);
    pantalla.parentElement.hidden = !admitePantalla;
    function mensaje(tono, titulo, texto = '') {
        resultado.dataset.tono = tono;
        const dibujo = { resuelto: 'check', abierto: 'reloj', rechazada: 'aviso', info: 'entrada' }[tono];
        resultado.innerHTML = `${icono(dibujo, 'size-6 shrink-0')}<div><strong>${seguro(titulo)}</strong>${texto ? `<p>${seguro(texto)}</p>` : ''}</div>`;
    }
    function controles() {
        const desactivado = validando || Boolean(cerrado);
        camara.disabled = desactivado || esperando || !admiteCamara;
        manual.disabled =
            form.querySelector('button').disabled =
            form.elements.token.disabled =
                desactivado;
        const texto = esperando
            ? 'Abriendo cámara…'
            : pausa
              ? 'Escanear siguiente'
              : flujo
                ? 'Apagar cámara'
                : 'Activar cámara';
        camara.innerHTML = icono('camara') + texto;
        manual.setAttribute('aria-expanded', String(!form.hidden));
        manual.innerHTML =
            icono('codigos', 'size-4') + (form.hidden ? ' Ingresar código' : ' Ocultar campo de código');
        manual.hidden = !admiteCamara;
    }
    function detener() {
        turno++;
        clearTimeout(timer);
        lector?.terminate();
        lector = null;
        flujo?.getTracks().forEach((t) => t.stop());
        flujo = null;
        video.srcObject = null;
        visor.hidden = true;
        esperando = pausa = false;
        controles();
    }
    function sinCamara(texto) {
        detener();
        form.hidden = false;
        mensaje('abierto', 'Ingresá el código manualmente', texto);
        controles();
    }
    function inicio() {
        if (cerrado) mensaje('abierto', 'Validación deshabilitada', cerrado);
        else if (!admiteCamara)
            sinCamara(
                window.isSecureContext
                    ? 'La cámara no está disponible en este navegador.'
                    : 'Para usar la cámara, abrí iVento con HTTPS.'
            );
        else
            mensaje(
                'info',
                'Listo para validar',
                'Cada lectura válida registra un ingreso. Podés usar la cámara o el código.'
            );
        controles();
    }
    async function validar(valor) {
        if (validando || cerrado || !panel.open) return;
        const token = valor.trim();
        if (!token) {
            mensaje('rechazada', 'Ingresá un código');
            return;
        }
        validando = true;
        controles();
        mensaje('info', 'Verificando entrada…');
        try {
            const respuesta = await api('validar-entrada', id, { token });
            form.reset();
            mensaje(
                'resuelto',
                'Acceso permitido',
                respuesta.titular.username + ' · ' + fechaPuerta(respuesta.titular.ingreso)
            );
            refrescar(respuesta.titular);
        } catch (err) {
            if (err.usada) {
                form.reset();
                mensaje('abierto', 'Entrada ya utilizada', err.message);
                refrescar();
            } else if (err.status === 400) {
                mensaje('rechazada', 'Acceso denegado', err.message);
            } else {
                mensaje(
                    'rechazada',
                    'No se pudo confirmar el ingreso',
                    err.status ? err.message : 'Revisá la conexión y el historial antes de reintentar.'
                );
                if ([401, 403, 404].includes(err.status)) {
                    detener();
                    refrescar();
                }
            }
        } finally {
            validando = false;
            controles();
            if (panel.open && !form.hidden) form.elements.token.select();
            if (panel.open) resultado.scrollIntoView({ block: 'nearest' });
        }
    }
    function capturar() {
        if (!flujo || pausa || validando || document.hidden || !panel.open) return;
        if (video.readyState < 2 || !video.videoWidth) {
            timer = setTimeout(capturar, 160);
            return;
        }
        const lado = Math.min(video.videoWidth, video.videoHeight);
        const tam = Math.min(700, lado);
        if (canvas.width !== tam) canvas.width = canvas.height = tam;
        try {
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(
                video,
                (video.videoWidth - lado) / 2,
                (video.videoHeight - lado) / 2,
                lado,
                lado,
                0,
                0,
                tam,
                tam
            );
            const { data, width, height } = ctx.getImageData(0, 0, tam, tam);
            lector.postMessage({ data, width, height }, [data.buffer]);
        } catch {
            sinCamara('No se pudo leer la imagen de la cámara.');
        }
    }
    async function activar() {
        const actual = ++turno;
        esperando = true;
        form.hidden = true;
        controles();
        mensaje('info', 'Permití el acceso a la cámara');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false,
            });
            if (actual !== turno || document.hidden || !panel.open) {
                stream.getTracks().forEach((t) => t.stop());
                return;
            }
            flujo = stream;
            flujo.getVideoTracks()[0].onended = () => {
                if (actual === turno) sinCamara('La cámara se desconectó.');
            };
            video.srcObject = flujo;
            visor.hidden = false;
            await video.play();
            if (actual !== turno) return;
            lector = new Worker('public/js/lector-qr.js');
            lector.onerror = () => {
                if (actual === turno) sinCamara('No se pudo iniciar el lector QR.');
            };
            lector.onmessage = ({ data }) => {
                if (actual !== turno || pausa || !panel.open || document.hidden) return;
                if (data === null) {
                    timer = setTimeout(capturar, 130);
                    return;
                }
                pausa = true;
                controles();
                if (!/^ivento:[a-f0-9]{48}$/.test(data)) {
                    mensaje('rechazada', 'QR inválido', 'Usá una entrada de iVento.');
                    return;
                }
                validar(data);
            };
            esperando = false;
            controles();
            mensaje(
                'info',
                'Centrá el QR en el recuadro',
                'La lectura registra el ingreso automáticamente.'
            );
            capturar();
        } catch (err) {
            if (actual === turno)
                sinCamara(
                    err.name === 'NotAllowedError'
                        ? 'Habilitá el permiso de cámara para escanear.'
                        : 'No se pudo abrir la cámara. Revisá si otra aplicación la está usando.'
                );
        }
    }
    camara.onclick = () => {
        if (pausa) {
            pausa = false;
            controles();
            mensaje('info', 'Acercá la siguiente entrada');
            capturar();
        } else if (flujo) {
            detener();
            inicio();
        } else activar();
    };
    manual.onclick = () => {
        detener();
        form.hidden = !form.hidden;
        if (!form.hidden) {
            mensaje('info', 'Validación manual', 'Usá el código que aparece debajo del QR.');
            form.elements.token.focus();
        } else inicio();
        controles();
    };
    form.elements.token.oninput = () => {
        if (!validando && !cerrado)
            mensaje('info', 'Validación manual', 'Confirmá el código para registrar el ingreso.');
    };
    form.onsubmit = (ev) => {
        ev.preventDefault();
        validar(form.elements.token.value);
    };
    el('salir-puerta').onclick = () => panel.close();
    async function pantallaActiva() {
        if (bloqueo || !pantalla.checked || !panel.open || document.hidden) return;
        try {
            const lock = await navigator.wakeLock.request('screen');
            if (!pantalla.checked || !panel.open || document.hidden) {
                await lock.release();
                return;
            }
            bloqueo = lock;
            lock.addEventListener('release', () => {
                if (bloqueo === lock) {
                    bloqueo = null;
                    if (!document.hidden) pantalla.checked = false;
                }
            });
        } catch {
            pantalla.checked = false;
            el('estado-pantalla').textContent =
                'El dispositivo no permitió mantener la pantalla encendida.';
        }
    }
    function liberar() {
        bloqueo?.release().catch(() => {});
        bloqueo = null;
    }
    pantalla.onchange = () => {
        el('estado-pantalla').textContent = '';
        if (pantalla.checked) pantallaActiva();
        else liberar();
    };
    function cerrar() {
        detener();
        liberar();
        pantalla.checked = false;
        form.reset();
    }
    panel.addEventListener('close', cerrar);
    window.addEventListener('pagehide', () => {
        if (panel.open) panel.close();
        cerrar();
    });
    document.addEventListener('visibilitychange', () => {
        if (!panel.open) return;
        if (document.hidden) {
            if ((flujo || esperando) && !validando)
                mensaje('info', 'Cámara pausada', 'Volvé a activarla para continuar.');
            detener();
            liberar();
        } else {
            pantallaActiva();
            refrescar();
        }
    });
    return {
        abrir() {
            form.hidden = true;
            el('estado-pantalla').textContent = '';
            panel.showModal();
            panel.scrollTop = 0;
            if (!validando) inicio();
        },
        resumen(e, ingresos, emitidas) {
            el('nombre-evento').textContent = e.titulo;
            el('contador-puerta').textContent = ingresos.length + ' de ' + emitidas + ' ingresos';
            el('ultimos-puerta').innerHTML = historialPuerta(ingresos.slice(0, 5));
            const anterior = cerrado;
            cerrado = estadoPuerta(e);
            if (cerrado) {
                detener();
                inicio();
            } else if (anterior) inicio();
        },
        aviso(texto) {
            el('aviso-puerta').textContent = texto;
        },
    };
}
