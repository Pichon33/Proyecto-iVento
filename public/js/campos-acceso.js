'use strict';

function requisitosClave(clave) {
    const longitud = Array.from(clave).length;
    const reglas = [
        longitud >= 6,
        /[a-z]/.test(clave) && /[A-Z]/.test(clave),
        /[0-9!@#$%^&*]/.test(clave),
        longitud > 0 && new TextEncoder().encode(clave).length <= 72,
    ];
    const nivel = !longitud
        ? 0
        : !reglas.every(Boolean) || longitud < 10
          ? 1
          : longitud < 12
            ? 2
            : longitud < 16
              ? 3
              : 4;
    return { reglas, nivel };
}

function mostrarFortaleza(clave) {
    const { reglas, nivel } = requisitosClave(clave.value);
    document.getElementById('nivel-clave').textContent = ['Sin evaluar', 'Baja', 'Media', 'Buena', 'Alta'][
        nivel
    ];
    document.getElementById('barra-clave').value = nivel;
    document
        .querySelectorAll('#reglas-clave li')
        .forEach((li, i) => li.classList.toggle('cumple', reglas[i]));
    return reglas.every(Boolean);
}

function prepararCamposAcceso() {
    const el = (id) => document.getElementById(id);
    document.querySelectorAll('[data-ojo]').forEach((b) => {
        b.hidden = false;
        b.addEventListener('click', () => {
            const input = el(b.dataset.ojo);
            input.type = input.type === 'password' ? 'text' : 'password';
            b.setAttribute('aria-pressed', String(input.type === 'text'));
        });
    });
    const codigo = el('codigo');
    if (codigo) {
        const reloj = el('tiempo-codigo');
        const alternar = el('alternar-codigo');
        let respaldo = false;
        function modo(recuperacion) {
            respaldo = recuperacion;
            codigo.classList.toggle('iv-sec-otp', !respaldo);
            codigo.inputMode = respaldo ? 'text' : 'numeric';
            codigo.placeholder = respaldo ? 'Pegá tu código' : '';
            el('etiqueta-codigo').textContent = respaldo ? 'Código de recuperación' : 'Código de seguridad';
            if (reloj) reloj.hidden = respaldo;
            codigo.setAttribute('aria-label', el('etiqueta-codigo').textContent);
            if (alternar)
                alternar.textContent = respaldo
                    ? 'Usar código por correo'
                    : 'Usar un código de recuperación';
        }
        if (alternar) {
            alternar.hidden = false;
            alternar.addEventListener('click', () => {
                codigo.value = '';
                modo(!respaldo);
                codigo.focus();
            });
        }
        modo(Boolean(alternar && !reloj));
        codigo.addEventListener('input', () => {
            const limpio = codigo.value.replace(/[\s-]/g, '');
            if (alternar && limpio.length === 24) modo(true);
            if (!respaldo) codigo.value = limpio.replace(/\D/g, '').slice(0, 6);
        });
        const error = el('error-codigo');
        if (error) {
            const limpiar = () => {
                error.textContent = '';
                codigo.removeAttribute('aria-invalid');
            };
            codigo.addEventListener('input', limpiar);
            alternar?.addEventListener('click', limpiar);
            codigo.form.addEventListener('submit', (evento) => {
                const limpio = codigo.value.replace(/[\s-]/g, '');
                if (respaldo ? /^[0-9a-f]{24}$/i.test(limpio) : /^\d{6}$/.test(limpio)) return;
                evento.preventDefault();
                codigo.setAttribute('aria-invalid', 'true');
                error.textContent = respaldo
                    ? 'Completá los 24 caracteres del código de recuperación.'
                    : 'Completá los seis números del código.';
                codigo.focus();
            });
        }
        if (reloj) {
            const fin = Date.now() + Number(reloj.dataset.restante) * 1000;
            const actualizar = () => {
                const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
                reloj.textContent = s
                    ? 'El código vence en ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
                    : 'El código venció. Solicitá uno nuevo.';
                if (!s) clearInterval(intervalo);
            };
            const intervalo = setInterval(actualizar, 1000);
            actualizar();
        }
    }
}
document.addEventListener('DOMContentLoaded', prepararCamposAcceso);
