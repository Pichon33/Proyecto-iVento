// Aceptar solo páginas conocidas de esta misma instalación. Los accesos
// directos y las pestañas sin referencia conservan el destino del enlace.
function prepararRetorno() {
    const enlace = document.querySelector('[data-volver], .iv-back');
    if (!enlace || !document.referrer) return;
    const anterior = new URL(document.referrer);
    const actual = new URL(location.href);
    const raiz = actual.pathname.replace(/index[.]php$/, '');
    if (anterior.origin !== actual.origin || ![actual.pathname, raiz].includes(anterior.pathname)) return;
    const origen = anterior.searchParams.get('ruta') || 'home';
    const destino = actual.searchParams.get('ruta');
    if (!origen || origen === destino) return;
    const secciones = {
        home: 'Inicio',
        seguridad: 'Seguridad',
        menu: 'Mi espacio',
        perfil: 'Mi perfil',
        usuario: 'Perfil',
        comunidad: 'Comunidad',
        mapa: 'Mapa',
        eventos: 'Eventos',
        favoritos: 'Guardados',
        entradas: 'Mis entradas',
        notificaciones: 'Notificaciones',
        admin: 'Administración',
        moderacion: 'Moderación',
        publicaciones: 'Mis publicaciones',
        'admin/eventos': 'Eventos de administración',
        'admin/usuarios': 'Usuarios',
        'admin/ubicaciones': 'Ubicaciones',
        'admin/categorias': 'Categorías',
        'admin/cortes': 'Cortes de calle',
    };
    if (!Object.hasOwn(secciones, origen)) return;
    const etiqueta = 'Volver a ' + secciones[origen];
    enlace.href = anterior.href;
    if (enlace.hasAttribute('aria-label')) {
        enlace.setAttribute('aria-label', etiqueta);
        enlace.title = etiqueta;
    } else {
        const icono = enlace.querySelector('svg');
        enlace.replaceChildren(...(icono ? [icono] : []), ' ' + etiqueta);
    }
}
document.addEventListener('DOMContentLoaded', prepararRetorno);

// Cuando se vuelve a la entrada anterior exacta, conservar scroll y Adelante.
// Con otra procedencia, una pestaña nueva o un navegador sin esta API se usa el href.
document.addEventListener('click', (evento) => {
    const enlace = evento.target.closest('a[data-volver], a[data-historial], a.volver-admin, a.iv-back');
    if (
        !enlace ||
        evento.defaultPrevented ||
        evento.button ||
        evento.ctrlKey ||
        evento.metaKey ||
        evento.shiftKey ||
        evento.altKey
    )
        return;
    const nav = window.navigation;
    if (!nav?.canGoBack) return;
    const anterior = nav.entries()[nav.currentEntry.index - 1];
    if (!anterior?.url) return;
    const destino = new URL(enlace.href);
    const origen = new URL(anterior.url);
    // Los enlaces de los listados pueden ordenar los mismos filtros de otra forma.
    for (const url of [destino, origen]) url.searchParams.sort();
    if (destino.href !== origen.href) return;
    evento.preventDefault();
    history.back();
});
