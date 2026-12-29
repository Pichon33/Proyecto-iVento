(() => {
    const barra = document.querySelector('.iv-admin-bar');
    const menu = barra.querySelector('nav');
    const panel = barra.querySelector('dialog');
    const marca = barra.querySelector('.iv-logo-tematico');
    const escritorio = matchMedia('(min-width: 981px)');

    function cerrarGrupos(salvo) {
        barra.querySelectorAll('details[open]').forEach((grupo) => {
            if (!grupo.contains(salvo)) grupo.open = false;
        });
    }

    document.addEventListener('click', (evento) => {
        cerrarGrupos(evento.target);
        if (evento.target === panel && evento.clientX >= panel.getBoundingClientRect().right) panel.close();
    });
    document.addEventListener('focusin', (evento) => cerrarGrupos(evento.target));
    document.addEventListener('keydown', (evento) => {
        if (evento.key !== 'Escape') return;
        const abierto = barra.querySelector('details[open]');
        if (abierto) {
            evento.preventDefault();
            abierto.open = false;
            abierto.querySelector('summary').focus();
        }
    });

    // El mismo menú pasa al diálogo móvil, con foco contenido y cierre nativo.
    barra.querySelector('#abrir-menu-admin').addEventListener('click', () => {
        cerrarGrupos(null);
        panel.append(menu);
        panel.showModal();
    });
    panel.querySelector('button').addEventListener('click', () => panel.close());
    panel.addEventListener('close', () => {
        cerrarGrupos(null);
        marca.after(menu);
    });
    escritorio.addEventListener('change', () => {
        if (panel.open) panel.close();
        cerrarGrupos(null);
    });
    window.addEventListener('pagehide', () => {
        cerrarGrupos(null);
        if (panel.open) {
            panel.close();
            marca.after(menu);
        }
    });

    // Actualizar solo las filas y el filtro. Escribir no debe crear un historial
    // por cada pausa ni quitar el foco del teclado en el teléfono.
    const formulario = document.querySelector('.buscador-admin');
    if (!formulario) return;
    const campo = formulario.querySelector('input[type=search]');
    const tabla = document.querySelector('.panel-tabla-admin');
    const crear = document.querySelector('.encabezado-listado .boton-admin');
    let demora, consulta;
    async function buscar() {
        const url = new URL(formulario.action);
        const filtros = new URLSearchParams(new FormData(formulario));
        if (!filtros.get('busqueda')) filtros.delete('busqueda');
        url.search = filtros;
        consulta = new AbortController();
        const { signal } = consulta;
        tabla.setAttribute('aria-busy', 'true');
        try {
            const respuesta = await fetch(url, { signal });
            if (!respuesta.ok || respuesta.redirected) throw Error('Listado no disponible');
            const pagina = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
            const resultado = pagina.querySelector('.panel-tabla-admin');
            if (!resultado) throw Error('Listado no disponible');
            if (signal.aborted) return;
            tabla.replaceChildren(...resultado.childNodes);
            if (crear) crear.href = pagina.querySelector('.encabezado-listado .boton-admin').href;
            history.replaceState(history.state, '', url);
        } catch (error) {
            if (!signal.aborted) location.replace(url);
        } finally {
            if (!signal.aborted) tabla.removeAttribute('aria-busy');
        }
    }
    campo.addEventListener('input', () => {
        consulta?.abort();
        clearTimeout(demora);
        demora = setTimeout(buscar, 350);
    });
    formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        clearTimeout(demora);
        consulta?.abort();
        buscar();
    });
    window.addEventListener('pagehide', () => {
        clearTimeout(demora);
        consulta?.abort();
        tabla.removeAttribute('aria-busy');
    });
})();
