'use strict';

function iniciarPortada(datos) {
    const selector = document.getElementById('ciudad-inicio');
    selector.addEventListener('change', () => selector.form.requestSubmit());
    // Al volver con Atrás, la selección debe coincidir con la portada restaurada.
    window.addEventListener('pageshow', () => selector.form.reset());
    if (datos.destacados.length) montarDestacados(datos.destacados, true);
    const cerca = document.querySelector('.iv-home-near');
    if (cerca) cerca.innerHTML = datos.cerca.map((e) => tarjetaCatalogo(e)).join('');

    const mas = document.getElementById('mas-categorias');
    const enlaces = [...document.querySelectorAll('#lista-categorias a')];
    for (const enlace of enlaces) {
        const nombre = enlace.querySelector('strong').textContent;
        const simbolo = /gastronom|comida/i.test(nombre) ? 'gastronomia' : iconoInteres(nombre);
        enlace.dataset.icono = simbolo;
        enlace.querySelector('use').setAttribute('href', 'public/img/iconos.svg?v=7#' + simbolo);
    }
    function mostrarCategorias(todas) {
        enlaces.slice(6).forEach((a) => (a.hidden = !todas));
        mas.setAttribute('aria-expanded', String(todas));
        mas.querySelector('span').textContent = todas ? 'Ver menos' : 'Ver todas';
    }
    if (mas) {
        mostrarCategorias(false);
        mas.hidden = false;
        mas.addEventListener('click', () =>
            mostrarCategorias(mas.getAttribute('aria-expanded') !== 'true')
        );
    }

    function abrirInformacion() {
        const actual = document.getElementById(location.hash.slice(1));
        if (!actual?.matches('.iv-home-info details')) return;
        actual.open = true;
        actual.scrollIntoView({ block: 'nearest' });
    }
    window.addEventListener('hashchange', abrirInformacion);
    document.querySelector('.iv-footer-enlaces').addEventListener('click', (e) => {
        const enlace = e.target.closest('a');
        if (enlace?.hash && enlace.hash === location.hash) abrirInformacion();
    });
    abrirInformacion();
}
