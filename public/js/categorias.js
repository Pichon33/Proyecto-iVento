'use strict';

function categoriaVisual(categoria) {
    const c = String(categoria).toLowerCase();
    if (/música|musica|fiesta|nocturn/.test(c))
        return {
            icono: 'musica',
            color: '#7c3aed',
            grupo: 'musica',
            fondo: 'from-violet-700 via-indigo-800 to-slate-950',
        };
    if (/feria|gastronom|negocio|comida/.test(c))
        return {
            icono: 'tienda',
            color: '#f59e0b',
            grupo: 'feria',
            fondo: 'from-amber-600 via-orange-800 to-slate-950',
        };
    if (/juego|gaming|tecnolog/.test(c))
        return {
            icono: 'juego',
            color: '#0284c7',
            grupo: 'otros',
            fondo: 'from-sky-600 via-blue-800 to-slate-950',
        };
    if (/deport/.test(c))
        return {
            icono: 'deporte',
            color: '#0284c7',
            grupo: 'otros',
            fondo: 'from-sky-600 via-blue-800 to-slate-950',
        };
    return {
        icono: 'cultura',
        color: '#0d9488',
        grupo: 'cultura',
        fondo: 'from-teal-600 via-cyan-900 to-slate-950',
    };
}

function iconoInteres(nombre) {
    if (/comunidad|familia|voluntariado/i.test(nombre)) return 'comunidad';
    if (/bienestar|naturaleza/i.test(nombre)) return 'corazon';
    if (/taller|aprendizaje/i.test(nombre)) return 'estrella';
    return categoriaVisual(nombre).icono;
}
