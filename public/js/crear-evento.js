'use strict';
const porEditor = (id) => document.getElementById(id);
const pasosPublicacion = ['El plan', 'Fecha y acceso', 'Ubicación'];
const aproxLocalidades = ['Bonjour', 'Costa de Rosario', 'Rincón del Rey', 'Tomás Bell'];
function opcionesEditor(nombre, titulo, alternativas, valor) {
    return `<fieldset class="iv-choice"><legend>${titulo}</legend><div class="iv-choice-row">
        ${alternativas
            .map(
                ([id, texto, ico, ayuda]) => `<label>
            <input class="sr-only" type="radio" name="${nombre}" value="${id}" ${id === valor ? 'checked' : ''}>
            <span>${ico ? icono(ico) : ''}<strong>${texto}</strong>${ayuda ? `<small>${ayuda}</small>` : ''}</span>
        </label>`
            )
            .join('')}
    </div></fieldset>`;
}
function pasoPlan(e) {
    return `<section data-paso="0" class="iv-panel space-y-5">
        <h2 class="iv-section-title">Contanos el plan</h2>
        ${opcionesEditor(
            'tipo_publicacion',
            'Tipo de publicación',
            [
                ['Evento', 'Evento', 'calendario', 'Fiestas, ferias y actividades'],
                ['Negocio', 'Negocio', 'tienda', 'Locales y emprendimientos'],
            ],
            e.tipo_publicacion
        )}
        <div class="grid gap-4 sm:grid-cols-[1.3fr_1fr]">
            <label class="iv-label"><span id="nombre-plan">Nombre del evento</span>
                <input class="iv-input" name="titulo" maxlength="150" value="${seguro(e.titulo)}" placeholder="Un nombre que invite a sumarse" required>
            </label>
            <label class="iv-label">Categoría
                <span class="relative"><span id="ico-categoria" class="pointer-events-none absolute top-3 left-3"></span>
                <select class="iv-input pl-10" name="categoria" required>
                ${sesion.categorias.map((c) => `<option value="${Number(c.id_categoria)}" ${c.nombre === e.categoria ? 'selected' : ''}>${seguro(c.nombre)}</option>`).join('')}
                </select></span>
            </label>
        </div>
        <div class="space-y-2">
            <label class="iv-label">Descripción
                <textarea class="iv-input" name="descripcion" rows="4" maxlength="10000" required placeholder="Qué va a pasar, qué llevar y todo lo que hay que saber…">${seguro(e.descripcion)}</textarea>
            </label>
            <button type="button" class="iv-chip" id="sugerir-texto">${icono('lapiz', 'size-4')} Ayudarme con el texto</button>
        </div>
        <div><h3 class="mb-2 text-sm font-semibold">Portada <span class="iv-muted text-xs font-normal">Opcional</span></h3>
            <input hidden type="file" name="imagen" accept="image/jpeg,image/png,image/webp">
            <input type="hidden" name="quitar_imagen" value="0">
            <div id="zona-portada" class="iv-upload">
                <img id="portada-previa" alt="Vista previa de portada" hidden>
                <div class="min-w-0">
                    <button type="button" class="iv-btn-light" id="elegir-portada">${icono('foto')}Elegir imagen</button>
                    <button type="button" class="iv-chip" id="quitar-portada" hidden>Quitar</button>
                    <p class="iv-muted mb-0 mt-2 text-xs"><span class="max-sm:hidden">Podés arrastrar una imagen acá. </span>JPG, PNG o WebP de hasta 5 MB.</p>
                    <p class="iv-muted mt-1 mb-0 text-xs" id="info-portada"></p>
                </div>
            </div>
        </div>
    </section>`;
}
function pasoAcceso(e) {
    const conCupo = Number(e.cupo) > 0;
    const pago = Number(e.precio_uyu) > 0;
    return `<section data-paso="1" hidden class="iv-panel space-y-5">
        <h2 class="iv-section-title">Cuándo y para quién</h2>
        <div class="grid grid-cols-2 gap-3">
            <label class="iv-label">Fecha de inicio<input class="iv-input" type="date" name="fecha" value="${seguro(e.fecha)}" required></label>
            <label class="iv-label">Hora de inicio<input class="iv-input" type="time" name="hora" value="${seguro(e.hora?.slice(0, 5))}" required></label>
        </div>
        <details class="iv-form-options" ${e.fecha_fin ? 'open' : ''}><summary>Agregar finalización <span>Opcional</span></summary>
            <div class="mt-4 grid grid-cols-2 gap-3">
                <label class="iv-label">Fecha de fin<input class="iv-input" type="date" name="fecha_fin" value="${seguro(e.fecha_fin)}"></label>
                <label class="iv-label">Hora de fin<input class="iv-input" type="time" name="hora_fin" value="${seguro(e.hora_fin?.slice(0, 5))}"></label>
            </div>
        </details>
        <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-3">
                ${opcionesEditor(
                    'entrada',
                    'Entrada',
                    [
                        ['gratis', 'Gratis'],
                        ['pago', 'De pago'],
                    ],
                    pago ? 'pago' : 'gratis'
                )}
                <label class="iv-label" id="campo-precio">Precio en UYU<input class="iv-input" type="number" name="precio_uyu" min="0.01" max="99999999" step="0.01" value="${pago ? Number(e.precio_uyu) : ''}" required></label>
            </div>
            <div class="space-y-3">
                ${opcionesEditor(
                    'limite',
                    'Cupo',
                    [
                        ['no', 'Sin límite'],
                        ['si', 'Con cupo'],
                    ],
                    conCupo ? 'si' : 'no'
                )}
                <label class="iv-label" id="campo-cupo">Plazas disponibles<input class="iv-input" type="number" name="cupo" min="1" max="100000" value="${conCupo ? Number(e.cupo) : ''}" required>
                    <small class="iv-muted text-xs font-normal">Al completarse el cupo se abre la lista de espera.</small></label>
            </div>
        </div>
        ${opcionesEditor(
            'visibilidad',
            'Visibilidad',
            [
                ['publico', 'Público', 'comunidad'],
                ['privado', 'Privado', 'bloqueo'],
            ],
            e.visibilidad
        )}
        <p id="info-privado" class="iv-muted text-xs">Solo podrán acceder quienes tengan el código de invitación.</p>
        ${
            pagina === 'editar-evento'
                ? `<input type="hidden" name="recurrencia" value="${seguro(e.recurrencia)}"><p class="iv-muted">La edición cambia únicamente esta fecha.</p>`
                : opcionesEditor(
                      'recurrencia',
                      'Repetición',
                      [
                          ['ninguna', 'Una vez'],
                          ['semanal', 'Semanal'],
                          ['mensual', 'Mensual'],
                      ],
                      e.recurrencia
                  )
        }
        <p id="info-repeticion" class="iv-muted text-xs">Se crearán cuatro publicaciones, incluyendo la primera fecha.</p>
        <details class="iv-form-options"><summary>Opciones avanzadas <span>Edad y asistencia</span></summary>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
                <label class="iv-label">Edad mínima (0 para todas)<input class="iv-input" type="number" name="edad_minima" min="0" max="120" value="${Number(e.edad_minima)}" required></label>
                <label class="iv-label">Radio de asistencia en metros<input class="iv-input" type="number" name="radio_m" min="50" max="5000" value="${Number(e.radio_m)}" required></label>
            </div>
        </details>
    </section>`;
}
function pasoUbicacion(e) {
    return `<section data-paso="2" hidden class="iv-panel space-y-4">
        <h2 class="iv-section-title">Dónde nos encontramos</h2>
        <div class="grid gap-4 sm:grid-cols-2">
            <label class="iv-label">Lugar<input class="iv-input" name="lugar" maxlength="150" value="${seguro(e.nombre_lugar)}" placeholder="Nombre de la plaza, local o espacio" required></label>
            <label class="iv-label">Ciudad o localidad<select class="iv-input" name="ciudad" required><option value="">Elegí una localidad</option>${sesion.ciudades.map((c) => `<option value="${seguro(c)}" ${c === (e.ciudad || sesion.ciudadPerfil || 'Juan Lacaze') ? 'selected' : ''}>${seguro(c)}</option>`).join('')}</select></label>
        </div>
        <div id="mapa-alojamiento"><div id="editor-panel" class="iv-editor-panel">
            <div class="iv-editor-toolbar">
                <div class="flex gap-1" role="group" aria-label="Herramienta del mapa">
                    <button type="button" class="iv-chip" id="modo-ubicacion" aria-pressed="true">${icono('pin', 'size-4')} Ubicación</button>
                    <button type="button" class="iv-chip" id="modo-recorrido" aria-pressed="false">Recorrido</button>
                </div>
                <button type="button" id="ampliar-editor" class="iv-btn-light" aria-label="Ampliar mapa" title="Ampliar mapa">${iconoMapa(dibujosMapa.ampliar)}<span class="max-sm:hidden">Ampliar mapa</span></button>
            </div>
            <p id="mapa-instruccion" class="iv-muted mt-0 text-xs px-3"></p>
            ${marcoMapa('mapa-editor', 'Seleccionar ubicación en Uruguay')}
            <div class="iv-editor-info">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" id="usar-gps" class="iv-chip">${icono('ubicacion', 'size-4')}Usar mi ubicación</button>
                    <details class="iv-muted text-xs"><summary class="cursor-pointer">Coordenadas</summary>
                        <output id="coordenadas-editor">Todavía no elegiste una ubicación.</output>
                    </details>
                </div>
                <p role="status" id="mensaje-pin" class="iv-muted my-1 text-xs"></p>
                <div id="herramientas-recorrido" hidden>
                    <p id="puntos-recorrido" class="iv-muted text-xs" aria-live="polite"></p>
                    <div class="flex flex-wrap gap-2"><button type="button" class="iv-chip" id="deshacer-recorrido">Deshacer punto</button><button type="button" class="iv-chip" id="borrar-recorrido">Limpiar recorrido</button></div>
                </div>
            </div>
        </div></div>
        <details class="iv-form-options" id="indicaciones">
            <summary>Agregar indicaciones <span>Opcional</span></summary>
            <div class="iv-street-field mt-4"><label class="iv-label" for="calle-evento">Calle o referencia</label>
                <input class="iv-input mt-2" id="calle-evento" name="direccion" maxlength="255" value="${seguro(e.direccion)}" placeholder="Ej. entrada por el portón norte" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="calles-opciones" aria-describedby="calle-ayuda">
                <div id="calles-opciones" class="iv-street-options" role="listbox" aria-label="Calles de Juan Lacaze" hidden></div>
            </div>
            <p id="calle-ayuda" class="iv-muted text-xs my-2">Podés agregar una calle o una referencia para encontrar la entrada.</p>
        </details>
        <input type="hidden" name="latitud" value="${seguro(e.lat)}"><input type="hidden" name="longitud" value="${seguro(e.lng)}">
        ${sesion.cortesPublicos ? `<details class="iv-form-options"><summary>Solicitar un corte de calle</summary><label class="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" name="solicita_corte"> Solicitar autorización municipal</label><p class="iv-muted text-xs">Completá la fecha de fin y dibujá al menos dos puntos del recorrido.</p></details>` : ''}
    </section>`;
}

async function formularioEvento() {
    const edicion = pagina === 'editar-evento';
    let e = {
        titulo: '',
        descripcion: '',
        tipo_publicacion: 'Evento',
        edad_minima: 0,
        radio_m: 500,
        visibilidad: 'publico',
        recurrencia: 'ninguna',
        lat: null,
        lng: null,
        recorrido: [],
    };
    if (edicion) e = (await api('evento', parametros.get('id'))).evento;
    const puede = edicion
        ? e.permisos?.includes('editar')
        : ['Administrador', 'Organizador'].includes(sesion.usuario.rol);
    if (!puede) {
        contenido.innerHTML =
            tituloPagina('Organización', 'Publicá tu próximo evento') +
            vacio(
                'Se necesita una cuenta de organizador.',
                'El administrador del proyecto puede asignarte ese rol desde Usuarios.'
            );
        return;
    }
    eventoActual = e;
    const [, centros] = await Promise.all([
        cargarUruguay(),
        fetch('public/data/centros-colonia.json').then((r) => r.json()),
    ]);
    sesion.centros = centros;
    const clave = `${sesion.usuario.id}:${edicion ? e.id_evento : claveNuevaPublicacion(parametros.get('borrador'))}`;
    let borrador;
    try {
        borrador = await borradorLocal(clave, 'get');
    } catch {
        borrador = null;
    }
    puntosEditor = (borrador?.puntos || e.recorrido || []).slice();
    contenido.className = 'mx-auto max-w-7xl p-4 sm:p-6';
    contenido.innerHTML = `<header class="mb-5">
        <a data-volver class="mb-2 inline-flex items-center gap-1 text-sm text-violet-600 no-underline dark:text-iv-accent" href="${ruta('menu')}">${icono('volver', 'size-4')} Mi espacio</a>
        ${edicion && e.rechazo ? `<div class="iv-panel mb-3 text-sm break-words"><strong>Motivo del rechazo</strong><p class="mb-0">${seguro(e.rechazo)}</p></div>` : ''}
        <h1 class="iv-title">${edicion ? 'Editar publicación' : 'Creá tu próximo plan'}</h1>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span id="estado-borrador" class="iv-muted text-xs" role="status">El borrador se guarda en este dispositivo.</span>
            <button type="button" hidden id="descartar-borrador" class="iv-text-link">Descartar</button>
        </div>
    </header>
    <div class="iv-publish">
        <form data-form="guardar-evento" id="form-evento" class="min-w-0 space-y-4 iv-creator" novalidate enctype="multipart/form-data">
            <nav class="iv-steps" aria-label="Pasos de la publicación">${pasosPublicacion.map((nombre, i) => `<button type="button" data-indicador="${i}"><span>${i + 1}</span><strong>${nombre}</strong></button>`).join('')}</nav>
            <p id="paso-actual" class="sr-only" aria-live="polite"></p>
            ${pasoPlan(e)}${pasoAcceso(e)}${pasoUbicacion(e)}
            <div id="error-evento" role="alert" class="hidden iv-panel border-red-300 text-red-700 dark:text-red-300"></div>
            <div class="iv-step-actions">
                <button type="button" id="paso-anterior" class="iv-btn-light" aria-label="Atrás" hidden>${icono('volver', 'size-4')}<span class="max-sm:hidden">Atrás</span></button>
                <button type="button" id="abrir-previa" class="iv-btn-light lg:hidden">${icono('ojo', 'size-4')}Vista previa</button>
                <button type="submit" id="paso-siguiente" class="iv-btn ml-auto">Siguiente</button>
            </div>
        </form>
        <aside class="iv-publish-side max-lg:hidden" aria-label="Vista previa">
            <h2 class="iv-section-title flex items-center gap-2">${icono('ojo')} Vista previa</h2><div id="tarjeta-previa"></div>
        </aside>
    </div>
    <dialog id="dialogo-mapa" class="iv-editor-dialog" aria-label="Elegir ubicación y recorrido"><div class="iv-editor-dialog-heading"><strong>Ubicación y recorrido</strong><button type="button" id="cerrar-editor" class="iv-btn">Listo</button></div><div id="mapa-ampliado"></div></dialog>
    <dialog id="revision" class="iv-dialog" aria-labelledby="titulo-revision"></dialog>`;
    const form = porEditor('form-evento');
    const f = form.elements;
    if (borrador) {
        for (const [k, v] of Object.entries(borrador.campos)) {
            if (!f.namedItem(k) || k === 'imagen') continue;
            if (f[k].type === 'checkbox') f[k].checked = true;
            else f[k].value = v;
        }
        if (f.fecha_fin.value || f.hora_fin.value) f.fecha_fin.closest('details').open = true;
        form.portada = borrador.portada;
    }
    porEditor('indicaciones').open = Boolean(f.direccion?.value);
    prepararEtapas(form, e, clave, borrador);
    prepararCalles(form);
    porEditor('sugerir-texto').onclick = () => {
        const propuesta = `Te invitamos a ${f.titulo.value || 'un nuevo encuentro'}${f.lugar.value ? ' en ' + f.lugar.value : ''}${f.fecha.value ? ' el ' + fechaBonita(f.fecha.value) : ''}.\n\nCompartí una experiencia de ${f.categoria.selectedOptions[0].textContent.toLowerCase()} con tu comunidad.\n\nAntes de salir, revisá los horarios, el precio y la ubicación. ¡Te esperamos!`;
        modal(
            `<h2 class="iv-section-title">Una idea para empezar</h2><label class="iv-label">Revisá y completá la propuesta<textarea class="iv-input" id="texto-sugerido" rows="7">${seguro(propuesta)}</textarea></label><button type="button" class="iv-btn mt-4" data-accion="usar-sugerencia">Usar esta descripción</button>`
        );
    };
}

function prepararPresentacion(form, e) {
    const f = form.elements,
        zona = porEditor('zona-portada'),
        elegir = porEditor('elegir-portada');
    let url = form.portada ? URL.createObjectURL(form.portada) : '';
    function cambiarArchivo(archivo) {
        f.imagen.value = '';
        if (
            archivo &&
            (archivo.size > 5 * 1024 * 1024 ||
                !['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type))
        ) {
            aviso('Elegí una imagen JPG, PNG o WebP de hasta 5 MB.');
            return;
        }
        if (url) URL.revokeObjectURL(url);
        form.portada = archivo;
        url = archivo ? URL.createObjectURL(archivo) : '';
        f.quitar_imagen.value = archivo ? '0' : '1';
        form.actualizar();
    }
    elegir.onclick = () => f.imagen.click();
    porEditor('quitar-portada').onclick = () => cambiarArchivo(null);
    f.imagen.onchange = () => {
        if (f.imagen.files.length) cambiarArchivo(f.imagen.files[0]);
    };
    zona.ondragover = (ev) => {
        ev.preventDefault();
        zona.classList.add('is-over');
    };
    zona.ondragleave = () => zona.classList.remove('is-over');
    zona.ondrop = (ev) => {
        ev.preventDefault();
        zona.classList.remove('is-over');
        if (ev.dataTransfer.files.length) cambiarArchivo(ev.dataTransfer.files[0]);
    };
    const previa = porEditor('tarjeta-previa');
    porEditor('abrir-previa').onclick = () =>
        modal(`<h2 class="iv-section-title">Vista previa</h2>${previa.innerHTML}`);
    form.previsualizar = () => {
        const negocio = f.tipo_publicacion.value === 'Negocio',
            pago = f.entrada.value === 'pago',
            cupo = f.limite.value === 'si';
        f.precio_uyu.disabled = porEditor('campo-precio').hidden = !pago;
        f.cupo.disabled = porEditor('campo-cupo').hidden = !cupo;
        porEditor('info-privado').hidden = f.visibilidad.value !== 'privado';
        porEditor('info-repeticion').hidden =
            pagina === 'editar-evento' || f.recurrencia.value === 'ninguna';
        porEditor('nombre-plan').textContent = negocio ? 'Nombre del negocio' : 'Nombre del evento';
        const categoria = f.categoria.selectedOptions[0]?.textContent || 'Categoría';
        const [, ico, color] = gruposMapa[grupoMapa({ categoria })];
        const marca = porEditor('ico-categoria');
        marca.style.color = color;
        marca.innerHTML = icono(ico);
        const personalizada = url || (f.quitar_imagen.value === '1' ? '' : imagenSegura(e.imagen));
        const imagen = personalizada || portadaCatalogo({ categoria });
        const foto = porEditor('portada-previa');
        foto.hidden = !personalizada;
        if (personalizada) foto.src = personalizada;
        elegir.innerHTML = icono('foto', 'size-4') + (personalizada ? 'Cambiar imagen' : 'Elegir imagen');
        porEditor('quitar-portada').hidden = !personalizada;
        porEditor('info-portada').textContent = personalizada
            ? form.portada?.name || 'Portada actual'
            : 'Se usará la portada de la categoría.';
        const titulo = f.titulo.value.trim() || (negocio ? 'Nombre de tu negocio' : 'Nombre de tu evento');
        const fecha = f.fecha.value ? fechaBonita(f.fecha.value) : 'Fecha a definir';
        const lugar = [f.lugar.value, f.ciudad.value].filter(Boolean).join(' · ');
        const costo = pago
            ? Number(f.precio_uyu.value) > 0
                ? precio({ precio_uyu: f.precio_uyu.value })
                : 'De pago'
            : 'Gratis';
        previa.innerHTML = `<article class="iv-sample">
            <div class="relative"><img alt="" class="iv-discovery-photo" src="${imagen}">
                <span class="iv-sample-category" style="background:${color}">${icono(ico, 'size-4')}${seguro(categoria)}</span>
            </div>
            <div class="p-4 space-y-3">
                <div class="flex items-center justify-between gap-2 text-xs font-semibold"><span class="iv-muted text-xs">${negocio ? 'Negocio' : 'Evento'} · ${f.visibilidad.value === 'privado' ? 'Privado' : 'Público'}</span><span class="iv-badge">${seguro(costo)}</span></div>
                <h3 class="text-xl leading-tight font-bold">${seguro(titulo)}</h3>
                <p>${icono('calendario', 'size-4')}${seguro(fecha + (f.hora.value ? ' · ' + f.hora.value : ''))}</p>
                <p>${icono('pin', 'size-4')}${seguro(lugar || 'Lugar a definir')}</p>
                ${f.descripcion.value ? `<div class="iv-muted line-clamp-3 text-sm">${seguro(f.descripcion.value)}</div>` : ''}
            </div>
        </article>
        <p class="iv-muted mt-3 text-xs flex gap-2">${icono('escudo', 'size-4 shrink-0')}${sesion.usuario.admin ? 'Se publicará al confirmar.' : 'Quedará pendiente de aprobación.'}</p>`;
    };
    form.previsualizar();
}

function revisarPublicacion(form, mostrar) {
    const f = form.elements,
        revision = porEditor('revision'),
        edicion = pagina === 'editar-evento';
    const fecha = (campo) => campo.value.split('-').reverse().join('/');
    const fila = (n, datos) => `<section class="iv-summary">
        <div class="flex items-center justify-between gap-2"><strong>${pasosPublicacion[n]}</strong>
        <button class="iv-text-link" type="button" data-corregir="${n}" aria-label="Editar ${pasosPublicacion[n]}">${icono('lapiz', 'size-4')}Editar</button></div>
        ${datos
            .filter(Boolean)
            .map((t) => `<p>${seguro(t)}</p>`)
            .join('')}
    </section>`;
    const reenviar = edicion && eventoActual.estado === 'Rechazado' && !sesion.usuario.admin;
    const confirmar = reenviar
        ? 'Reenviar a revisión'
        : edicion
          ? 'Guardar cambios'
          : !sesion.usuario.admin
            ? 'Enviar a revisión'
            : f.tipo_publicacion.value === 'Negocio'
              ? 'Publicar negocio'
              : 'Publicar evento';
    revision.innerHTML = `<h2 class="iv-title" id="titulo-revision">Revisá tu publicación</h2>
        <img class="mt-4 rounded-xl iv-discovery-photo" alt="Portada" src="${seguro(porEditor('tarjeta-previa').querySelector('img').getAttribute('src'))}">
        ${fila(0, [f.titulo.value, f.tipo_publicacion.value + ' · ' + f.categoria.selectedOptions[0].textContent, f.descripcion.value])}
        ${fila(1, [
            fecha(f.fecha) +
                ' · ' +
                f.hora.value +
                (f.fecha_fin.value ? ' a ' + fecha(f.fecha_fin) + ' · ' + f.hora_fin.value : ''),
            (f.precio_uyu.disabled ? 'Gratis' : precio({ precio_uyu: f.precio_uyu.value })) +
                ' · ' +
                (f.cupo.disabled ? 'Sin límite de cupo' : f.cupo.value + ' plazas') +
                ' · ' +
                (f.visibilidad.value === 'privado' ? 'Privado' : 'Público'),
            (Number(f.edad_minima.value) ? 'Desde ' + f.edad_minima.value + ' años' : 'Todas las edades') +
                ' · Radio de ' +
                f.radio_m.value +
                ' m',
            edicion
                ? 'Se modifica solo esta fecha.'
                : { ninguna: 'Una sola vez', semanal: '4 fechas semanales', mensual: '4 fechas mensuales' }[
                      f.recurrencia.value
                  ],
        ])}
        ${fila(2, [
            f.lugar.value + ' · ' + f.ciudad.value,
            f.direccion.value,
            f.latitud.value + ', ' + f.longitud.value,
            puntosEditor.length ? 'Recorrido de ' + puntosEditor.length + ' puntos' : '',
            f.solicita_corte?.checked ? 'Solicitud de corte de calle' : '',
        ])}
        <p class="iv-muted text-xs my-3">${sesion.usuario.admin ? 'La publicación quedará aprobada.' : 'La publicación quedará pendiente de aprobación.'}</p>
        <div class="iv-review-actions"><button type="button" class="iv-btn-light" id="volver-editor">Volver</button>
        <button type="submit" form="form-evento" id="confirmar-publicacion" class="iv-btn">${confirmar}</button></div>`;
    porEditor('volver-editor').onclick = () => revision.close();
    revision.querySelectorAll('[data-corregir]').forEach(
        (btn) =>
            (btn.onclick = () => {
                revision.close();
                mostrar(Number(btn.dataset.corregir));
            })
    );
    revision.showModal();
    revision.scrollTop = 0;
}

function publicacionGuardada(r) {
    const revision = porEditor('revision');
    const mensaje = sesion.usuario.admin
        ? pagina === 'editar-evento'
            ? 'Cambios guardados'
            : '¡Publicación lista!'
        : 'Enviada a revisión';
    revision.innerHTML = `<div class="space-y-4 text-center">
        <div class="mx-auto grid size-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">${icono('check', 'size-7')}</div>
        <h2 class="iv-title" id="titulo-revision">${mensaje}</h2>
        <p class="iv-muted">${seguro(r.mensaje)}${r.cantidad > 1 ? ' Se crearon ' + r.cantidad + ' fechas.' : ''}</p>
        <a class="iv-btn w-full" href="${ruta('evento', r.id)}">Ver publicación</a>
        <a class="iv-btn-light w-full" href="${ruta('publicaciones')}">Mis publicaciones</a></div>`;
    revision.oncancel = null;
    revision.onclose = () => location.replace(ruta('evento', r.id));
    revision.querySelector('a').focus();
}
// La última repetición mantiene la duración, igual que guardar-evento.php.
function ultimaPublicacion(fecha, hora, fechaFin, horaFin, recurrencia) {
    const [y, m, d] = fecha.split('-').map(Number);
    const ultima = new Date(fecha + 'T00:00:00Z');
    if (!Number.isFinite(ultima.getTime())) return { inicio: fecha, fin: fechaFin };
    if (recurrencia === 'semanal') ultima.setUTCDate(d + 21);
    else {
        ultima.setUTCDate(1);
        ultima.setUTCMonth(m + 2);
        ultima.setUTCDate(
            Math.min(
                d,
                new Date(Date.UTC(ultima.getUTCFullYear(), ultima.getUTCMonth() + 1, 0)).getUTCDate()
            )
        );
    }
    const inicio = ultima.toISOString().slice(0, 10);
    let fin = '';
    if (fechaFin && horaFin && hora) {
        const duracion = Date.parse(fechaFin + 'T' + horaFin + 'Z') - Date.parse(fecha + 'T' + hora + 'Z');
        const final = new Date(Date.parse(inicio + 'T' + hora + 'Z') + duracion);
        if (Number.isFinite(final.getTime())) fin = final.toISOString().slice(0, 10);
    }
    return { inicio, fin };
}
function prepararEtapas(form, e, clave, borrador) {
    prepararPresentacion(form, e);
    prepararBorrador(form, clave, borrador);
    let paso = 0,
        editorMapa;
    const paneles = [...form.querySelectorAll('[data-paso]')];
    const error = document.getElementById('error-evento');
    const f = form.elements;
    const historica = () =>
        pagina === 'editar-evento' &&
        f.fecha.value === e.fecha &&
        f.fecha_fin.value === (e.fecha_fin || '');
    function fechas() {
        [f.fecha, f.fecha_fin, f.hora_fin].forEach((c) => c.setCustomValidity(''));
        f.fecha.min = historica() ? e.fecha : sesion.hoy;
        f.fecha.max = f.fecha_fin.max = sesion.fecha_maxima;
        f.fecha_fin.min = f.fecha.value || sesion.hoy;
        if (Boolean(f.fecha_fin.value) !== Boolean(f.hora_fin.value)) {
            (f.fecha_fin.value ? f.hora_fin : f.fecha_fin).setCustomValidity(
                'Completá la fecha y la hora de finalización juntas.'
            );
        }
        if (
            f.fecha_fin.value &&
            f.hora_fin.value &&
            f.fecha.value + 'T' + f.hora.value > f.fecha_fin.value + 'T' + f.hora_fin.value
        ) {
            f.hora_fin.setCustomValidity('La finalización debe ser posterior al inicio.');
        }
        const repeticion = f.recurrencia.value;
        if (pagina !== 'editar-evento' && repeticion !== 'ninguna' && f.fecha.value) {
            const ultima = ultimaPublicacion(
                f.fecha.value,
                f.hora.value,
                f.fecha_fin.value,
                f.hora_fin.value,
                repeticion
            );
            if (ultima.inicio > sesion.fecha_maxima || ultima.fin > sesion.fecha_maxima)
                f.fecha.setCustomValidity(
                    'Las cuatro fechas deben quedar dentro del próximo año. Elegí una fecha más cercana.'
                );
        }
    }
    for (const radio of form.querySelectorAll('[name=recurrencia]'))
        radio.addEventListener('input', fechas);
    ['fecha', 'hora', 'fecha_fin', 'hora_fin'].forEach((k) => f[k].addEventListener('input', fechas));
    fechas();

    let maximo = 0;
    const indicadores = [...form.querySelectorAll('[data-indicador]')];
    indicadores.forEach(
        (el, i) =>
            (el.onclick = () => {
                for (let j = paso; j < i; j++) if (!validar(j)) return;
                mostrar(i);
            })
    );
    function mostrar(n, enfocar = true) {
        paso = n;
        maximo = Math.max(n, maximo);
        paneles.forEach((panel, i) => (panel.hidden = i !== n));
        indicadores.forEach((el, i) => {
            el.dataset.estado = i === n ? 'actual' : i < n ? 'completo' : 'pendiente';
            el.disabled = i === n || i > maximo;
            el.querySelector('span').innerHTML = i < n ? icono('check', 'size-4') : String(i + 1);
            if (i === n) el.setAttribute('aria-current', 'step');
            else el.removeAttribute('aria-current');
        });
        porEditor('paso-actual').textContent = `Paso ${n + 1} de 3 · ${pasosPublicacion[n]}`;
        porEditor('paso-anterior').hidden = n === 0;
        porEditor('paso-siguiente').textContent = n === 2 ? 'Revisar' : 'Siguiente';
        error.classList.add('hidden');
        if (enfocar) {
            const titulo = paneles[n].querySelector('h2');
            titulo.tabIndex = -1;
            titulo.focus({ preventScroll: true });
            form.querySelector('.iv-steps').scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        if (n === 2) {
            if (!editorMapa) editorMapa = prepararMapaEditor(form, e);
            else editorMapa.ajustar();
        }
    }
    function validar(n) {
        fechas();
        for (const k of ['titulo', 'descripcion', 'lugar'])
            f[k].setCustomValidity(f[k].value.trim() ? '' : 'Completá este campo.');
        const invalido = [...paneles[n].querySelectorAll('input,select,textarea')].find(
            (c) => !c.checkValidity()
        );
        if (invalido) {
            mostrar(n, false);
            const detalles = invalido.closest('details');
            if (detalles) detalles.open = true;
            invalido.reportValidity();
            return false;
        }
        if (n === 2) {
            let mensaje = '';
            if (!f.latitud.value || !f.longitud.value)
                mensaje = 'Marcá la ubicación del evento en el mapa.';
            else if (puntosEditor.length === 1)
                mensaje = 'El recorrido necesita al menos dos puntos. Agregá otro o limpiá el recorrido.';
            else if (!dentroDeUruguay([+f.latitud.value, +f.longitud.value]))
                mensaje = 'Marcá la ubicación dentro de Uruguay.';
            else if (puntosEditor.some((p, i) => !dentroDeUruguay(p, puntosEditor[i - 1])))
                mensaje =
                    'El recorrido debe quedar dentro de Uruguay. Corregí los puntos antes de continuar.';
            else if (f.solicita_corte?.checked && (!f.fecha_fin.value || puntosEditor.length < 2))
                mensaje =
                    'Para el corte de calle, indicá la finalización en el paso 2 y dibujá al menos dos puntos.';
            if (mensaje) {
                mostrar(2, false);
                error.textContent = mensaje;
                error.classList.remove('hidden');
                error.scrollIntoView({ block: 'center' });
                return false;
            }
        }
        return true;
    }
    document.getElementById('paso-anterior').addEventListener('click', () => mostrar(paso - 1));

    form.validarEnvio = (boton) => {
        if (paso < 2) {
            if (validar(paso)) mostrar(paso + 1);
            return false;
        }
        const revision = porEditor('revision');
        if (revision.open && boton === porEditor('confirmar-publicacion')) {
            revision.oncancel = (ev) => ev.preventDefault();
            revision.querySelectorAll('button').forEach((b) => (b.disabled = true));
            boton.textContent = 'Guardando…';
            return true;
        }
        for (let i = 0; i < 3; i++) if (!validar(i)) return false;
        revisarPublicacion(form, mostrar);
        return false;
    };
    mostrar(0, false);
}

function prepararMapaEditor(form, e) {
    const panel = document.getElementById('editor-panel');
    const ventana = document.getElementById('dialogo-mapa');
    const instruccion = document.getElementById('mapa-instruccion');
    const ampliar = document.getElementById('ampliar-editor');
    const f = form.elements,
        mensaje = porEditor('mensaje-pin'),
        gps = porEditor('usar-gps');
    const centroLocal = () => sesion.centros?.[f.ciudad.value] || sesion.centroMapa || [-34.435, -57.43541];
    const zoomLocal = () => (aproxLocalidades.includes(f.ciudad.value) ? 10 : 14);
    let punto = f.latitud.value && f.longitud.value ? [+f.latitud.value, +f.longitud.value] : null;
    if (punto && !dentroDeUruguay(punto)) {
        mensaje.textContent =
            'La ubicación anterior queda fuera del contorno. Marcá el lugar dentro de Uruguay.';
        punto = null;
    }
    const inicio = punto || centroLocal();
    let modo = 'ubicacion',
        base,
        marcador;

    function coordenadas(p) {
        punto = p;
        const [lat, lng] = p;
        form.elements.latitud.value = lat.toFixed(7);
        form.elements.longitud.value = lng.toFixed(7);
        document.getElementById('coordenadas-editor').textContent =
            `Latitud (Y): ${lat.toFixed(6)} · Longitud (X): ${lng.toFixed(6)}`;
    }
    function valido(p, anterior) {
        const ok = dentroDeUruguay(p, anterior);
        if (ok) porEditor('error-evento').classList.add('hidden');
        mensaje.textContent = ok ? '' : 'Elegí un punto y un recorrido dentro de Uruguay.';
        return ok;
    }
    function ubicar(p, guardar = true) {
        if (!valido(p)) {
            if (marcador) marcador.ubicar(punto);
            return;
        }
        if (!marcador) marcador = base.pinMovil(p, ubicar);
        else marcador.ubicar(p);
        coordenadas(p);
        if (guardar) form.actualizar();
    }
    function dibujar() {
        base.recorridos([{ puntos: puntosEditor, color: '#7c3aed', vertices: true }]);
        document.getElementById('puntos-recorrido').textContent =
            puntosEditor.length + ' de 300 puntos · Los tramos unen los puntos que marcás.';
        document.getElementById('deshacer-recorrido').disabled = document.getElementById(
            'borrar-recorrido'
        ).disabled = !puntosEditor.length;
        if (modo === 'recorrido')
            instruccion.textContent =
                puntosEditor.length >= 300
                    ? 'Llegaste al máximo de 300 puntos. Podés deshacer el último.'
                    : 'Cada toque agrega un punto. Arrastrá el mapa para moverte.';
    }
    function cambiarModo(tipo) {
        modo = tipo;
        const ubicando = modo === 'ubicacion';
        for (const t of ['ubicacion', 'recorrido'])
            document.getElementById('modo-' + t).setAttribute('aria-pressed', String(t === modo));
        document.getElementById('herramientas-recorrido').hidden = ubicando;
        panel.dataset.modo = modo;
        if (ubicando)
            instruccion.textContent = 'Tocá el mapa para colocar el pin. Podés arrastrarlo para ajustar.';
        marcador?.editable(ubicando);
        base.dobleClic(ubicando);
        dibujar();
    }
    function centrar() {
        if (modo === 'recorrido' && puntosEditor.length >= 2)
            base.encuadrar(punto ? [punto, ...puntosEditor] : puntosEditor);
        else
            base.ver(
                punto || puntosEditor[0] || centroLocal(),
                punto ? Math.max(15, base.zoom()) : zoomLocal()
            );
    }
    const editor = mapaIncrustado(
        'mapa-editor',
        inicio,
        punto ? 15 : zoomLocal(),
        (motor) => {
            base = motor;
            marcador = null;
            if (punto) ubicar(punto, false);
            cambiarModo(modo);
            base.clic((p) => {
                if (modo === 'ubicacion') ubicar(p);
                else if (puntosEditor.length < 300 && valido(p, puntosEditor.at(-1))) {
                    puntosEditor.push(p);
                    dibujar();
                    form.actualizar();
                }
            });
            return centrar;
        },
        true
    );

    for (const tipo of ['ubicacion', 'recorrido']) {
        document.getElementById('modo-' + tipo).addEventListener('click', () => cambiarModo(tipo));
    }
    document.getElementById('deshacer-recorrido').addEventListener('click', () => {
        puntosEditor.pop();
        dibujar();
        form.actualizar();
    });
    document.getElementById('borrar-recorrido').addEventListener('click', () => {
        puntosEditor = [];
        dibujar();
        form.actualizar();
    });
    f.ciudad.addEventListener('change', () => {
        marcador?.quitar();
        marcador = punto = null;
        f.latitud.value = f.longitud.value = '';
        porEditor('coordenadas-editor').textContent = 'Todavía no elegiste una ubicación.';
        cambiarModo('ubicacion');
        base.ver(centroLocal(), zoomLocal());
        mensaje.textContent =
            (zoomLocal() === 10 ? 'Zona aproximada. ' : '') +
            'Marcá el nuevo lugar.' +
            (puntosEditor.length ? ' Revisá también el recorrido.' : '');
        form.actualizar();
    });
    gps.onclick = () => {
        const error = () => {
            gps.disabled = false;
            mensaje.textContent = 'No pudimos obtener tu ubicación. Marcá el lugar en el mapa.';
        };
        if (!navigator.geolocation) return error();
        gps.disabled = true;
        mensaje.textContent = 'Buscando tu ubicación…';
        const ciudad = f.ciudad.value,
            anterior = punto;
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                gps.disabled = false;
                if (ciudad !== f.ciudad.value || anterior !== punto || porEditor('revision').open) {
                    mensaje.textContent = '';
                    return;
                }
                const p = [coords.latitude, coords.longitude];
                if (!valido(p)) return;
                cambiarModo('ubicacion');
                ubicar(p);
                base.ver(p, 17);
                mensaje.textContent = 'Revisá que el lugar coincida con la localidad elegida.';
            },
            error,
            { timeout: 10000, enableHighAccuracy: true }
        );
    };

    let scrollAnterior = '';
    ampliar.addEventListener('click', () => {
        scrollAnterior = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.getElementById('mapa-ampliado').append(panel);
        ampliar.hidden = true;
        ventana.showModal();
        editor.ajustar();
        document.getElementById('cerrar-editor').focus();
    });
    document.getElementById('cerrar-editor').addEventListener('click', () => ventana.close());
    ventana.addEventListener('close', () => {
        document.getElementById('mapa-alojamiento').append(panel);
        ampliar.hidden = false;
        document.body.style.overflow = scrollAnterior;
        editor.ajustar();
        ampliar.focus({ preventScroll: true });
    });
    return editor;
}

async function prepararCalles(form) {
    const campo = form.elements.direccion,
        ciudad = form.elements.ciudad;
    const lista = document.getElementById('calles-opciones');
    const ayuda = document.getElementById('calle-ayuda');
    let calles = [],
        opciones = [],
        activa = -1;
    const normalizar = (t) =>
        t
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleLowerCase('es')
            .trim();
    function cerrar() {
        lista.hidden = true;
        campo.setAttribute('aria-expanded', 'false');
        campo.removeAttribute('aria-activedescendant');
        activa = -1;
        opciones = [];
    }
    function elegir(i) {
        campo.value = opciones[i];
        form.actualizar();
        cerrar();
        campo.focus();
    }
    function mostrar() {
        if (ciudad.value !== 'Juan Lacaze' || !calles.length) {
            cerrar();
            return;
        }
        if (!campo.value.trim()) {
            cerrar();
            return;
        }
        opciones = calles.filter((c) => normalizar(c).includes(normalizar(campo.value)));
        activa = -1;
        campo.removeAttribute('aria-activedescendant');
        if (!opciones.length) {
            cerrar();
            return;
        }
        lista.innerHTML = opciones
            .map(
                (c, i) =>
                    `<div id="calle-opcion-${i}" role="option" aria-selected="false" data-calle="${i}">${seguro(c)}</div>`
            )
            .join('');
        lista.hidden = false;
        campo.setAttribute('aria-expanded', 'true');
    }
    campo.addEventListener('focus', mostrar);
    campo.addEventListener('input', mostrar);
    campo.addEventListener('blur', cerrar);
    lista.addEventListener('mousedown', (ev) => ev.preventDefault());
    lista.addEventListener('click', (ev) => {
        const item = ev.target.closest('[data-calle]');
        if (item) elegir(Number(item.dataset.calle));
    });
    campo.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
            cerrar();
            ev.preventDefault();
            return;
        }
        if (['ArrowDown', 'ArrowUp'].includes(ev.key)) {
            ev.preventDefault();
            if (lista.hidden) mostrar();
            if (!opciones.length) return;
            activa = (activa + (ev.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length;
            lista
                .querySelectorAll('[role=option]')
                .forEach((el, i) => el.setAttribute('aria-selected', String(i === activa)));
            const el = document.getElementById('calle-opcion-' + activa);
            campo.setAttribute('aria-activedescendant', el.id);
            el.scrollIntoView({ block: 'nearest' });
        } else if (ev.key === 'Enter' && !lista.hidden && activa >= 0) {
            ev.preventDefault();
            elegir(activa);
        }
    });
    ciudad.addEventListener('change', () => {
        cerrar();
        ayuda.textContent =
            ciudad.value === 'Juan Lacaze'
                ? 'Buscá una calle y agregá el número o la esquina. Si falta, podés escribirla.'
                : 'Podés agregar una calle o una referencia para encontrar la entrada.';
    });
    try {
        const respuesta = await fetch('public/data/calles-juan-lacaze.json');
        if (!respuesta.ok) throw Error();
        const datos = await respuesta.json();
        calles = datos.calles;
        if (ciudad.value === 'Juan Lacaze')
            ayuda.textContent = `${calles.length} calles registradas · Buscá por nombre y agregá el número o esquina. Si falta, podés escribirla.`;
    } catch (_) {
        ayuda.textContent = 'Podés escribir una referencia. Las sugerencias no están disponibles.';
    }
}
