document.addEventListener('DOMContentLoaded', function () {
    const error = document.getElementById('error-formulario');
    const resultado = error || document.querySelector('[data-resultado-acceso][tabindex]');
    if (resultado) resultado.focus();
});

// Evitar envíos duplicados y mostrar cuándo se puede solicitar otro código o enlace.
document.addEventListener('DOMContentLoaded', function () {
    const formularios = document.querySelectorAll('form[data-acceso]');
    let enviando = false;
    formularios.forEach(function (form) {
        form.querySelectorAll('button:not([type=button])').forEach(
            (boton) => (boton.dataset.textoOriginal = boton.textContent)
        );
        form.addEventListener('submit', function (evento) {
            if (evento.defaultPrevented) return;
            if (enviando) {
                evento.preventDefault();
                return;
            }
            enviando = true;
            form.dataset.enviando = 'true';
            form.setAttribute('aria-busy', 'true');
            const boton = evento.submitter;
            // Un botón disabled deja de enviarse: conservar su acción en un campo oculto.
            if (boton && boton.name) {
                const accion = document.createElement('input');
                accion.type = 'hidden';
                accion.name = boton.name;
                accion.value = boton.value;
                accion.dataset.accionTemporal = 'true';
                form.appendChild(accion);
            }
            formularios.forEach((f) =>
                f.querySelectorAll('button:not([type=button])').forEach((b) => (b.disabled = true))
            );
            if (boton) boton.textContent = 'Un momento…';
        });
    });
    const relojes = Array.from(document.querySelectorAll('[data-reenviar]')).map((boton) => ({
        boton,
        hasta: Date.now() + Math.max(0, Number(boton.dataset.espera) || 0) * 1000,
    }));
    function actualizarEspera() {
        relojes.forEach(function ({ boton, hasta }) {
            if (enviando) return;
            const segundos = Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
            boton.disabled = segundos > 0;
            boton.textContent =
                segundos > 0
                    ? 'Reenviar en ' +
                      Math.floor(segundos / 60) +
                      ':' +
                      String(segundos % 60).padStart(2, '0')
                    : boton.dataset.textoOriginal;
        });
    }
    actualizarEspera();
    if (relojes.length) window.setInterval(actualizarEspera, 1000);
    window.addEventListener('pageshow', function (evento) {
        if (!evento.persisted) return;
        enviando = false;
        formularios.forEach(function (form) {
            delete form.dataset.enviando;
            form.removeAttribute('aria-busy');
            form.querySelectorAll('[data-accion-temporal]').forEach((campo) => campo.remove());
            form.querySelectorAll('button:not([type=button])').forEach(function (boton) {
                boton.disabled = false;
                boton.textContent = boton.dataset.textoOriginal;
            });
        });
        actualizarEspera();
    });
});
