'use strict';

function mensajeCampoAcceso(id, valor, clave, registro) {
    if (id === 'usuario' && !valor.trim()) return 'Completá tu nombre de usuario.';
    if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()))
        return 'Ingresá un correo válido.';
    if (id === 'contrasena') {
        if (!valor) return 'Escribí tu contraseña.';
        if (new TextEncoder().encode(valor).length > 72) return 'Usá una contraseña de hasta 72 bytes.';
        if (registro && !requisitosClave(valor).reglas.every(Boolean))
            return 'Completá los requisitos de la contraseña.';
    }
    if (id === 'confirmar' && (!valor || valor !== clave)) return 'Las contraseñas no coinciden.';
    return '';
}

function prepararCredenciales(form) {
    const clave = document.getElementById('contrasena');
    const confirmar = document.getElementById('confirmar');
    const campos = [...form.querySelectorAll('.iv-access-input input')];
    const revisados = new Set();
    function validar(input) {
        let mensaje = mensajeCampoAcceso(input.id, input.value, clave?.value, !!confirmar);
        if (input.validity.typeMismatch) mensaje = 'Ingresá un correo válido.';
        document.getElementById('error-' + input.id).textContent = mensaje;
        input.setAttribute('aria-invalid', String(Boolean(mensaje)));
        return !mensaje;
    }
    function evaluarClave() {
        if (!confirmar) return;
        document.getElementById('fuerza').hidden = !clave.value;
        mostrarFortaleza(clave);
        const coincide = confirmar.value && clave.value === confirmar.value;
        document.getElementById('coincidencia').textContent = coincide ? 'Las contraseñas coinciden.' : '';
    }
    for (const input of campos) {
        if (input.getAttribute('aria-invalid') === 'true') revisados.add(input);
        input.addEventListener('blur', () => {
            revisados.add(input);
            validar(input);
        });
        input.addEventListener('input', () => {
            if (revisados.has(input) || input === confirmar) validar(input);
            if (input === clave || input === confirmar) {
                evaluarClave();
                if (input === clave && confirmar?.value) validar(confirmar);
            }
        });
        if (input.hasAttribute('data-contrasena')) {
            const aviso = input.closest('.iv-access-field').querySelector('.iv-access-caps');
            const comprobar = (evento) => {
                aviso.hidden = !evento.getModifierState('CapsLock');
            };
            input.addEventListener('keydown', comprobar);
            input.addEventListener('keyup', comprobar);
            input.addEventListener('blur', () => {
                aviso.hidden = true;
            });
        }
    }
    form.noValidate = true;
    form.addEventListener('submit', (evento) => {
        evaluarClave();
        const errores = campos.filter((input) => {
            revisados.add(input);
            return !validar(input);
        });
        if (errores.length) {
            evento.preventDefault();
            errores[0].focus();
        }
    });
    evaluarClave();
    window.addEventListener('pageshow', evaluarClave);
}

function vigilarEnlace(reloj) {
    const fin = Date.now() + Number(reloj.dataset.restante) * 1000;
    const form = reloj.closest('form');
    function actualizar() {
        const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
        reloj.textContent =
            String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
        if (s || form.hidden || form.dataset.enviando) return;
        clearInterval(intervalo);
        form.reset();
        form.hidden = true;
        document.getElementById('error-formulario')?.remove();
        const titulo = document.getElementById('titulo-acceso');
        titulo.textContent = 'El enlace venció';
        titulo.nextElementSibling.textContent = 'Tu contraseña no cambió. Pedí otro enlace para continuar.';
        document.querySelector('.iv-recovery-icon').hidden = false;
        document.querySelector('.iv-access-side h2').textContent = '¿Se terminó el tiempo?';
        document.querySelector('.iv-access-side p').textContent =
            'Podés solicitar otro enlace para continuar.';
        const pedir = document.getElementById('pedir-enlace');
        pedir.className = 'iv-btn w-full';
        pedir.focus();
    }
    const intervalo = setInterval(actualizar, 1000);
    window.addEventListener('pageshow', actualizar);
    document.addEventListener('visibilitychange', actualizar);
    actualizar();
}

document.addEventListener('DOMContentLoaded', () => {
    const reloj = document.getElementById('tiempo-enlace');
    if (reloj) vigilarEnlace(reloj);
    const form = document.getElementById('credenciales');
    if (form) prepararCredenciales(form);
    const error = document.querySelector('.iv-access-error:not(:empty)');
    if (error) error.focus();
    const gustos = document.querySelector('.iv-welcome-interests');
    if (!gustos) return;
    const opciones = [...gustos.querySelectorAll('input')];
    for (const input of opciones) {
        const simbolo = iconoInteres(input.value);
        input.parentElement.dataset.icono = simbolo;
        input.nextElementSibling
            .querySelector('use')
            .setAttribute('href', 'public/img/iconos.svg?v=6#' + simbolo);
    }
    function contar() {
        const marcados = opciones.filter((input) => input.checked);
        const excedido = Array.from(marcados.map((input) => input.value).join(',')).length > 500;
        document.querySelector('button[value=guardar]').disabled = excedido;
        document.getElementById('estado-gustos').textContent = excedido
            ? 'Quitá algún interés para guardar.'
            : !marcados.length
              ? 'Opcional. Podés continuar sin elegir intereses.'
              : marcados.length === 1
                ? '1 interés seleccionado'
                : marcados.length + ' intereses seleccionados';
    }
    gustos.addEventListener('change', contar);
    window.addEventListener('pageshow', contar);
    contar();
});
