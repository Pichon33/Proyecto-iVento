'use strict';

const tiposAviso = {
    seguridad: ['Seguridad de la cuenta', 'escudo', 'Seguridad'],
    entrada: ['Entrada disponible', 'entrada', 'Entradas'],
    comentarios: ['Comentario', 'comentario', 'Comentarios'],
    seguidores: ['Nuevo seguidor', 'persona', 'Nuevos seguidores'],
    colaboracion: ['Colaboración', 'comunidad', 'Colaboraciones'],
    cambios: ['Novedades del evento', 'calendario', 'Novedades de eventos'],
    horario: ['Fecha y horario', 'reloj', 'Cambios de horario'],
    cancelacion: ['Evento cancelado', 'cerrar', 'Cancelaciones'],
    recordatorios: ['Recordatorio', 'aviso', 'Recordatorios'],
    social: ['Comunidad', 'comunidad', 'Actividad social'],
    inaccesible: ['Actividad no disponible', 'bloqueo', ''],
};

function tipoAviso(n) {
    if (n.clase === 'entrada' && !Number(n.qr_disponible)) return ['Entrada', 'entrada', 'Entradas'];
    return tiposAviso[n.clase] || tiposAviso.social;
}

function accionAviso(n) {
    const evento = 'index.php?ruta=evento&id=' + Number(n.id_evento);
    if (n.clase === 'seguridad') return ['Ver actividad', 'index.php?ruta=seguridad#actividad'];
    if (n.clase === 'seguidores' && n.actor)
        return ['Ver perfil', 'index.php?ruta=usuario&id=' + Number(n.actor)];
    if (Number(n.invitacion_equipo))
        return ['Ver invitaciones', 'index.php?ruta=notificaciones#invitaciones-equipo'];
    if (!n.id_evento) return null;
    if (n.clase === 'entrada')
        return [
            Number(n.qr_disponible) ? 'Mostrar QR' : 'Ver entrada',
            'index.php?ruta=entradas&id=' + Number(n.id_evento),
        ];
    if (n.clase === 'comentarios')
        return n.comentario
            ? ['Ver comentario', evento + '#comentario-' + Number(n.comentario)]
            : ['Ver comentarios', evento + '#comentarios'];
    if (n.clase === 'recordatorios') return ['Cómo llegar', evento + '#ubicacion-evento'];
    if (n.clase === 'horario' || n.clase === 'cambios') return ['Ver cambios', evento];
    return ['Ver evento', evento];
}

function fechaAviso(n, hoy, ahora) {
    const minutos = Math.floor((ahora - n.instante) / 60);
    const dias = Math.round((Date.parse(hoy) - Date.parse(n.fecha.slice(0, 10))) / 86400000);
    const hora = n.fecha.slice(11, 16);
    if (dias === 0) {
        if (minutos < 1) return 'Ahora';
        if (minutos < 60) return minutos === 1 ? 'Hace 1 minuto' : 'Hace ' + minutos + ' minutos';
        return 'Hoy a las ' + hora;
    }
    if (dias === 1) return 'Ayer a las ' + hora;
    return (
        new Date(n.fecha.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-UY', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        }) +
        ' · ' +
        hora
    );
}

function contadorAvisos(total) {
    const contador = document.getElementById('contador-avisos');
    if (contador) {
        contador.textContent = total > 99 ? '99+' : total;
        contador.classList.toggle('hidden', !total);
        contador.parentElement?.setAttribute('aria-label', 'Notificaciones, ' + total + ' sin leer');
    }
    document.querySelector('[data-total-avisos]')?.replaceChildren(String(total));
}

// También se usa en Administración y Mi espacio, donde no se carga experiencia.js.
function activarCampana(enlace) {
    const pc = matchMedia('(min-width: 1024px)');
    const panel = document.createElement('section');
    panel.id = 'ultimos-avisos';
    panel.className = 'iv-bell-panel';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Últimas notificaciones');
    document.body.append(panel);
    const apiUrl = 'index.php?ruta=api&accion=';
    let version = 0;
    function cerrar() {
        panel.hidden = true;
        enlace.setAttribute('aria-expanded', 'false');
    }
    function ubicar() {
        if (!pc.matches) {
            cerrar();
            return;
        }
        const rect = enlace.getBoundingClientRect();
        panel.style.top = rect.bottom + scrollY + 8 + 'px';
        panel.style.right = Math.max(16, document.documentElement.clientWidth - rect.right) + 'px';
    }
    function fila(n, d) {
        const accion = accionAviso(n);
        const item = document.createElement('a');
        item.href = accion?.[1] || enlace.href;
        item.className = 'iv-bell-item';
        item.dataset.nueva = Number(n.leida) ? '0' : '1';
        const tipo = document.createElement('strong');
        tipo.textContent = tipoAviso(n)[0];
        const texto = document.createElement('span');
        texto.textContent = n.texto;
        const tiempo = document.createElement('small');
        tiempo.textContent = fechaAviso(n, d.hoy, d.ahora);
        item.append(tipo, texto, tiempo);
        item.addEventListener('click', async (ev) => {
            if (Number(n.leida) || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
            ev.preventDefault();
            try {
                const res = await fetch(apiUrl + 'leer&id=' + Number(n.id), {
                    method: 'POST',
                    headers: { 'X-CSRF-Token': d.csrf },
                });
                if (res.ok) contadorAvisos((await res.json()).avisos);
            } catch {
                /* El destino sigue disponible si falla el marcado. */
            }
            location.href = item.href;
        });
        return item;
    }
    async function refrescar() {
        if (document.hidden) return;
        const peticion = ++version;
        const abierto = !panel.hidden;
        try {
            const res = await fetch(apiUrl + 'notificaciones&modo=' + (abierto ? 'campana' : 'contador'));
            const d = await res.json();
            if (peticion !== version) return;
            if (!res.ok) {
                if (res.status === 401) {
                    cerrar();
                    contadorAvisos(0);
                }
                throw Error();
            }
            contadorAvisos(d.avisos);
            if (!abierto || panel.hidden) return;
            const pie = document.createElement('a');
            pie.className = 'iv-bell-all';
            pie.textContent = 'Ver todas las notificaciones';
            pie.href = enlace.href;
            const titulo = document.createElement('h2');
            titulo.textContent = 'Notificaciones · ' + d.avisos + ' sin leer';
            panel.replaceChildren(titulo, ...d.notificaciones.map((n) => fila(n, d)));
            if (!d.notificaciones.length) panel.append('Todo al día.');
            panel.append(pie);
        } catch {
            if (abierto && !panel.hidden && peticion === version)
                panel.innerHTML =
                    '<a class="iv-bell-all" href="index.php?ruta=notificaciones">Abrir Notificaciones</a>';
        }
    }
    enlace.setAttribute('aria-controls', panel.id);
    cerrar();
    enlace.addEventListener('click', (ev) => {
        if (!pc.matches || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
        ev.preventDefault();
        if (!panel.hidden) {
            cerrar();
            return;
        }
        enlace
            .closest('header')
            ?.querySelectorAll('details[open]')
            .forEach((d) => (d.open = false));
        ubicar();
        enlace.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        panel.textContent = 'Cargando avisos…';
        refrescar();
    });
    document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && !enlace.contains(e.target)) cerrar();
    });
    document.addEventListener('keydown', (e) => {
        if (panel.hidden) return;
        if (e.key === 'Escape') {
            cerrar();
            enlace.focus();
        } else if (e.key === 'Tab' && e.target === enlace && !e.shiftKey && panel.querySelector('a')) {
            e.preventDefault();
            panel.querySelector('a').focus();
        }
    });
    document.addEventListener('focusin', (e) => {
        if (!panel.contains(e.target) && e.target !== enlace) cerrar();
    });
    window.addEventListener('resize', () => {
        if (!panel.hidden) ubicar();
    });
    document.addEventListener('visibilitychange', refrescar);
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            cerrar();
            refrescar();
        }
    });
    setInterval(() => {
        if (!panel.contains(document.activeElement)) refrescar();
    }, 45000);
    if (!document.getElementById('app-contenido')) refrescar();
}
document.addEventListener('DOMContentLoaded', () => {
    const enlace = document.querySelector('[data-campana]');
    if (enlace) activarCampana(enlace);
});
