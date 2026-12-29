'use strict';

function iniciarSeguridad() {
    const el = (id) => document.getElementById(id);
    const menu = el('nav-seguridad');
    const tarjetas = Array.from(document.querySelectorAll('.iv-sec-card'));
    function resaltar(id) {
        menu?.querySelectorAll('a').forEach((a) => {
            if (a.hash === '#' + id) a.setAttribute('aria-current', 'location');
            else a.removeAttribute('aria-current');
        });
    }
    function abrir(id) {
        const destino = el(id);
        if (!destino || (!tarjetas.includes(destino) && id !== 'resumen')) return;
        if (id !== 'resumen') destino.open = true;
        resaltar(id);
        destino.scrollIntoView({ block: 'start' });
    }
    for (const tarjeta of tarjetas) {
        tarjeta.addEventListener('toggle', () => {
            if (tarjeta.open) resaltar(tarjeta.id);
            else if (menu?.querySelector('[aria-current]')?.hash === '#' + tarjeta.id) resaltar('resumen');
        });
    }
    if (menu) {
        document.querySelectorAll('#contenido a[href^="#"]').forEach((a) =>
            a.addEventListener('click', (e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                history.replaceState(history.state, '', a.hash);
                abrir(a.hash.slice(1));
            })
        );
        if (location.hash && !el('error-formulario') && !document.querySelector('[data-resultado-acceso]'))
            abrir(location.hash.slice(1));
        else if (
            document.querySelector('[data-resultado-acceso]') &&
            tarjetas.includes(el(location.hash.slice(1)))
        )
            el(location.hash.slice(1)).open = true;
        window.addEventListener('hashchange', () => abrir(location.hash.slice(1)));
    }

    const clave = el('nueva');
    if (clave) {
        const repetir = el('repetir');
        function evaluar() {
            const cumple = mostrarFortaleza(clave);
            clave.setCustomValidity(
                clave.value && !cumple ? 'Revisá los requisitos de tu contraseña.' : ''
            );
            const distinto = repetir.value && repetir.value !== clave.value;
            repetir.setCustomValidity(distinto ? 'Las contraseñas no coinciden.' : '');
            el('coincidencia').textContent = !repetir.value
                ? ''
                : distinto
                  ? 'Las contraseñas no coinciden.'
                  : 'Las contraseñas coinciden.';
        }
        el('form-clave').addEventListener('input', evaluar);
        evaluar();
    }
    const dialogo = el('confirmacion-cuenta');
    let pendiente;
    for (const form of document.querySelectorAll('[data-confirmar]')) {
        form.addEventListener('submit', (e) => {
            if (!dialogo.showModal || form.dataset.confirmado) return;
            e.preventDefault();
            pendiente = { form, boton: e.submitter || form.querySelector('button') };
            dialogo.querySelector('p').textContent = form.dataset.confirmar;
            dialogo.querySelector('.iv-btn').textContent = pendiente.boton.textContent;
            dialogo.showModal();
        });
    }
    dialogo.querySelector('.iv-btn-light').addEventListener('click', () => dialogo.close());
    dialogo.querySelector('.iv-btn').addEventListener('click', () => {
        const { form, boton } = pendiente;
        dialogo.close();
        form.dataset.confirmado = '1';
        form.requestSubmit(boton);
        delete form.dataset.confirmado;
    });

    const lista = el('mis-codigos');
    if (lista) {
        el('acciones-codigos').hidden = false;
        const texto = () => Array.from(lista.children, (li) => li.textContent).join('\r\n');
        const estado = el('estado-codigos');
        el('copiar-codigos').addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(texto());
                estado.textContent = 'Códigos copiados. Guardalos en un lugar privado.';
            } catch {
                window.getSelection()?.selectAllChildren(lista);
                estado.textContent = 'Copiá los códigos seleccionados o descargá el archivo.';
            }
        });
        el('descargar-codigos').addEventListener('click', () => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(
                new Blob(['iVento · Códigos de recuperación\r\n\r\n' + texto()], {
                    type: 'text/plain;charset=utf-8',
                })
            );
            a.download = 'iVento-recuperacion.txt';
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
            estado.textContent = 'Guardá el archivo en un lugar privado.';
        });
        window.addEventListener('pagehide', () => lista.replaceChildren());
    }
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) location.replace('index.php?ruta=seguridad');
    });
}
document.addEventListener('DOMContentLoaded', iniciarSeguridad);
