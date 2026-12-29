'use strict';

function buscarCiudadesPerfil(ciudades, texto) {
    const normalizar = (valor) =>
        valor
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    return ciudades.filter((ciudad) => normalizar(ciudad).includes(normalizar(texto)));
}

function iniciarEdicionPerfil() {
    const id = (clave) => document.getElementById(clave);
    const form = id('profileForm');
    const campos = form.elements;
    const resumen = document.querySelector('[data-resumen]');
    const privacidad = id('visibilidad');
    privacidad.innerHTML = opcionesCuenta(ajustesPrivacidad, JSON.parse(privacidad.dataset.opciones));
    const permisos = {};
    for (const opcion of privacidad.querySelectorAll('input')) {
        permisos[opcion.name] = opcion;
        opcion.name = 'visibilidad[' + opcion.name + ']';
    }
    const intereses = [...form.querySelectorAll('input[name="gustos[]"]')];
    for (const campo of intereses) {
        const icono = iconoInteres(campo.value);
        campo.parentElement.dataset.icono = icono;
        campo.nextElementSibling
            .querySelector('use')
            .setAttribute('href', 'public/img/iconos.svg?v=6#' + icono);
    }
    const foto = editorFotoPerfil(form, actualizar);
    const guardar = id('saveProfile');
    const aviso = id('error-perfil');
    const paneles = [...form.querySelectorAll('details')];
    const enlaces = [...document.querySelectorAll('.iv-edit-layout nav a')];
    const ajustes = Object.values(permisos);
    let guardando = false;

    function marcar(panel) {
        for (const enlace of enlaces) {
            if (panel && enlace.hash === '#' + panel.id) enlace.setAttribute('aria-current', 'location');
            else enlace.removeAttribute('aria-current');
        }
    }
    function abrir(objetivo, enfocar = false) {
        const panel = objetivo?.closest('details');
        if (!panel || !paneles.includes(panel)) return;
        panel.open = true;
        marcar(panel);
        panel.scrollIntoView({ block: 'start' });
        if (enfocar)
            (objetivo === panel ? panel.querySelector('summary') : objetivo).focus({ preventScroll: true });
    }
    for (const panel of paneles) {
        panel.addEventListener('toggle', () => {
            if (panel.open) marcar(panel);
            else if (enlaces.some((a) => a.hash === '#' + panel.id && a.hasAttribute('aria-current')))
                marcar(paneles.find((p) => p.open));
        });
    }
    for (const enlace of enlaces)
        enlace.onclick = (evento) => {
            evento.preventDefault();
            abrir(id(enlace.hash.slice(1)), true);
        };
    for (const boton of form.querySelectorAll('[data-privacidad]')) {
        boton.onclick = () => abrir(permisos[boton.dataset.privacidad], true);
    }
    const irAlAncla = () => abrir(id(location.hash.slice(1)), true);
    window.addEventListener('hashchange', irAlAncla);

    const busqueda = id('buscar-ciudad');
    const resultado = id('resultado-ciudad');
    const ciudades = [...campos.ciudad.options].map((o) => o.value).filter((c) => c && c !== 'conservar');
    function limpiarBusqueda() {
        busqueda.value = '';
        resultado.replaceChildren();
    }
    busqueda.addEventListener('input', () => {
        resultado.replaceChildren();
        if (!busqueda.value.trim()) return;
        const opciones = buscarCiudadesPerfil(ciudades, busqueda.value);
        if (!opciones.length) resultado.textContent = 'No hay coincidencias en Colonia.';
        for (const ciudad of opciones) {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.textContent = ciudad;
            boton.className = 'iv-btn-light text-sm';
            boton.onclick = () => {
                campos.ciudad.value = ciudad;
                limpiarBusqueda();
                campos.ciudad.focus();
                actualizar();
            };
            resultado.append(boton);
        }
    });
    campos.ciudad.addEventListener('change', limpiarBusqueda);
    busqueda.onkeydown = (evento) => {
        if (evento.key === 'Enter') {
            evento.preventDefault();
            resultado.querySelector('button')?.click();
        }
    };

    const detalle = (clave, texto) => {
        id(clave).querySelector('[data-detalle]').textContent = texto;
    };
    const modificado = (campo) =>
        campo.type === 'checkbox'
            ? campo.checked !== campo.defaultChecked
            : campo.value !== campo.defaultValue;
    const ciudadInicial = [...campos.ciudad.options].find((o) => o.defaultSelected)?.value || '';
    const cambioCorreo = () => campos.correo.value.trim() !== campos.correo.defaultValue;
    function hayCambios() {
        return (
            foto.cambio ||
            campos.ciudad.value !== ciudadInicial ||
            cambioCorreo() ||
            [campos.nombre, campos.telefono, campos.bio, ...intereses, ...ajustes].some(modificado)
        );
    }
    function advertir(evento) {
        evento.preventDefault();
        evento.returnValue = true;
    }
    function validar(campo, mensaje) {
        id('error-' + campo.name).textContent = mensaje;
        campo.setCustomValidity(mensaje);
        campo.setAttribute('aria-invalid', String(!!mensaje));
    }
    function actualizar() {
        const nombre = campos.nombre.value.trim();
        const gustos = intereses.filter((i) => i.checked);
        const ciudad = campos.ciudad.selectedOptions[0]?.dataset.anterior || campos.ciudad.value;
        const fotoActual = foto.mostrar(nombre);
        const cantidad = ajustes.filter((a) => a.checked).length;
        detalle('personal', nombre || 'Falta tu nombre');
        detalle('foto-perfil', fotoActual);
        detalle('ubicacion', ciudad || 'Sin ciudad');
        detalle(
            'gustos',
            gustos.length ? gustos.map((i) => i.value).join(' · ') : 'Sin intereses seleccionados'
        );
        detalle('contacto', campos.telefono.value.trim() ? 'Correo y teléfono' : 'Correo electrónico');
        detalle('privacidad', cantidad + ' de ' + ajustes.length + ' opciones activadas');
        id('contador-bio').textContent = campos.bio.value.length + ' / 300';
        for (const boton of form.querySelectorAll('[data-privacidad]')) {
            boton.textContent =
                (permisos[boton.dataset.privacidad].checked ? 'Visible en tu perfil' : 'Solo vos') +
                ' · Cambiar visibilidad';
        }
        resumen.querySelector('[data-nombre]').textContent = nombre || 'Tu nombre';
        const lugar = resumen.querySelector('[data-ciudad]');
        lugar.hidden = !ciudad || !permisos.ciudad.checked;
        lugar.textContent = lugar.hidden ? '' : ' · ' + ciudad;
        const bio = resumen.querySelector('[data-bio]');
        bio.textContent = campos.bio.value.trim();
        bio.hidden = !bio.textContent;
        const etiquetas = resumen.querySelector('[data-visible=intereses]');
        etiquetas.replaceChildren();
        if (permisos.intereses.checked) {
            for (const opcion of gustos) {
                const etiqueta = document.createElement('span');
                etiqueta.className = 'iv-sec-badge';
                etiqueta.append(opcion.nextElementSibling.cloneNode(true), opcion.value);
                etiquetas.append(etiqueta);
            }
        }
        for (const item of resumen.querySelectorAll('[data-visible]')) {
            item.hidden =
                !permisos[item.dataset.visible].checked ||
                item.dataset.visible === 'seguidores' ||
                (item.classList.contains('iv-edit-tags') && !item.childElementCount);
        }
        if (campos.password) {
            id('confirmar-correo').hidden = !cambioCorreo();
            campos.password.required = cambioCorreo();
            campos.password.disabled = !cambioCorreo();
            if (!cambioCorreo()) campos.password.value = '';
        }
        validar(campos.nombre, nombre ? '' : 'Escribí tu nombre de usuario.');
        validar(
            campos.correo,
            !campos.correo.value ||
                campos.correo.validity.typeMismatch ||
                !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(campos.correo.value)
                ? 'Revisá tu correo electrónico.'
                : ''
        );
        const excedido = [...gustos.map((i) => i.value).join(',')].length > 500;
        id('error-gustos').textContent = excedido
            ? 'Superaste los 500 caracteres. Quitá algún interés para guardar.'
            : '';
        const cambios = hayCambios();
        if (cambios) {
            window.addEventListener('beforeunload', advertir);
            id('perfil-guardado')?.remove();
        } else window.removeEventListener('beforeunload', advertir);
        form.classList.toggle('con-cambios', cambios);
        id('acciones-perfil').hidden = !cambios;
        guardar.disabled = guardando || !cambios || excedido;
    }
    id('ver-visitante').hidden = false;
    id('ver-visitante').onclick = () => {
        const dialogo = id('visitante');
        const copia = resumen.cloneNode(true);
        copia.querySelector('[data-ampliado]').hidden = false;
        copia.querySelector('[data-visible=seguidores]').hidden = !permisos.seguidores.checked;
        copia.querySelectorAll('[hidden]').forEach((el) => el.remove());
        dialogo.querySelector('[data-publico]').replaceChildren(copia);
        dialogo.querySelector('[data-aviso]').hidden = !hayCambios();
        dialogo.showModal();
    };
    id('visitante').onclose = () => id('visitante').querySelector('[data-publico]').replaceChildren();
    form.addEventListener('input', (evento) => {
        if (evento.target !== busqueda && evento.target.type !== 'file') actualizar();
    });
    form.addEventListener('reset', () => {
        aviso.hidden = true;
        // El evento reset se dispara antes de que el navegador restaure los controles.
        requestAnimationFrame(() => {
            limpiarBusqueda();
            foto.restaurar();
        });
    });
    form.noValidate = true;
    form.onsubmit = async (evento) => {
        evento.preventDefault();
        if (guardar.disabled || guardando || !hayCambios()) return;
        const invalido = form.querySelector(':invalid');
        if (invalido) {
            abrir(invalido, true);
            invalido.reportValidity();
            return;
        }
        const datos = new FormData(form);
        foto.adjuntar(datos);
        for (const opcion of ajustes) {
            if (modificado(opcion)) datos.set(opcion.name, opcion.checked ? '1' : '0');
            else datos.delete(opcion.name);
        }
        if (!modificado(campos.bio)) datos.delete('bio');
        if (!intereses.some(modificado)) {
            datos.delete('editar_intereses');
            datos.delete('gustos[]');
        }
        aviso.hidden = true;
        guardando = guardar.disabled = form.inert = true;
        guardar.textContent = 'Guardando…';
        try {
            const respuesta = await fetch(form.action, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: datos,
            });
            if (respuesta.redirected || respuesta.status === 403)
                throw new Error('Tu sesión cambió. Volvé a ingresar para guardar.');
            if (!respuesta.ok) throw new Error('No se pudo guardar el perfil. Volvé a intentarlo.');
            const resultado = await respuesta.json();
            if (!resultado.ok) throw new Error(resultado.error);
            window.removeEventListener('beforeunload', advertir);
            if (location.hash) history.replaceState(null, '', location.pathname + location.search);
            location.reload();
        } catch (error) {
            guardando = form.inert = false;
            guardar.textContent = 'Guardar cambios';
            aviso.textContent =
                error instanceof SyntaxError || error instanceof TypeError
                    ? 'No se pudo guardar. Revisá tu conexión y volvé a intentarlo.'
                    : error.message;
            aviso.hidden = false;
            actualizar();
            aviso.focus();
        }
    };
    window.addEventListener('pageshow', actualizar);
    actualizar();
    if (location.hash) irAlAncla();
    else if (matchMedia('(min-width:1024px)').matches) id('personal').open = true;
}

document.addEventListener('DOMContentLoaded', iniciarEdicionPerfil);
