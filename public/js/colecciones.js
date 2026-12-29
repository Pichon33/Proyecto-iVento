'use strict';

const iconosLista = {
    corazon: 'Corazón',
    estrella: 'Estrella',
    musica: 'Música',
    comunidad: 'Amigos',
    deporte: 'Deporte',
    cultura: 'Cultura',
    brujula: 'Paseos',
    tienda: 'Ferias',
};
const coloresLista = {
    violeta: '#7c3aed',
    azul: '#0369a1',
    verde: '#0f766e',
    rosa: '#be185d',
    naranja: '#c2410c',
    indigo: '#4338ca',
};

function insigniaLista(l) {
    const clave = Object.hasOwn(iconosLista, l.icono) ? l.icono : 'corazon';
    const color = Object.hasOwn(coloresLista, l.color) ? l.color : 'violeta';
    return `<span class="iv-list-mark" style="background-color:${coloresLista[color]}">${icono(clave)}</span>`;
}

const radiosEstilo = (campo, opciones, actual) =>
    `<div class="iv-saved-radios">${Object.entries(opciones)
        .map(
            ([k, t]) => `
            <label title="${campo === 'color' ? k : t}"><input type="radio" name="${campo}" value="${k}" aria-label="${campo === 'color' ? k : t}" ${actual === k ? 'checked' : ''}>
            <span>${campo === 'color' ? `<i style="background-color:${t}"></i>` : icono(k)}</span></label>`
        )
        .join('')}</div>`;
