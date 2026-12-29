'use strict';

// Coordenadas del lienzo, independientes del tamaño de la pantalla y de la densidad de píxeles.
function encuadrePerfil(ancho, alto, lado, giro, zoom, x, y) {
    const escala = (lado / Math.min(ancho, alto)) * zoom;
    const limiteX = Math.max(0, ((giro % 2 ? alto : ancho) * escala - lado) / 2);
    const limiteY = Math.max(0, ((giro % 2 ? ancho : alto) * escala - lado) / 2);
    return {
        escala,
        x: Math.max(-limiteX, Math.min(limiteX, x)),
        y: Math.max(-limiteY, Math.min(limiteY, y)),
    };
}

function editorFotoPerfil(form, actualizar) {
    const porId = (id) => document.getElementById(id);
    const dialogo = porId('recorte');
    const lienzo = dialogo.querySelector('canvas');
    const contexto = lienzo.getContext('2d');
    const lado = lienzo.width;
    const rango = dialogo.querySelector('input');
    const error = porId('error-avatar');
    const usar = porId('usar-foto');
    const anterior = document.querySelector('[data-avatar]').getAttribute('src');
    let archivo = null,
        vista = '',
        imagen,
        giro,
        x,
        y,
        arrastre,
        carga = 0;

    function dibujar() {
        const ajuste = encuadrePerfil(
            imagen.naturalWidth,
            imagen.naturalHeight,
            lado,
            giro,
            +rango.value,
            x,
            y
        );
        x = ajuste.x;
        y = ajuste.y;
        contexto.resetTransform();
        contexto.clearRect(0, 0, lado, lado);
        contexto.translate(lado / 2 + x, lado / 2 + y);
        contexto.rotate((giro * Math.PI) / 2);
        contexto.scale(ajuste.escala, ajuste.escala);
        contexto.drawImage(imagen, -imagen.naturalWidth / 2, -imagen.naturalHeight / 2);
    }
    async function abrir(origen) {
        const turno = ++carga;
        error.textContent = '';
        const nueva = new Image();
        nueva.src = origen;
        try {
            await nueva.decode();
            if (turno !== carga) return;
            imagen = nueva;
            giro = x = y = 0;
            rango.value = 1;
            arrastre = null;
            usar.disabled = false;
            dialogo.querySelector('[role=alert]').textContent = '';
            dibujar();
            dialogo.showModal();
        } catch {
            if (turno === carga)
                error.textContent = 'No se pudo abrir esa foto. Probá con una imagen JPG, PNG o WebP.';
        }
    }
    for (const input of [porId('avatarInput'), porId('camara-perfil')]) {
        input.addEventListener('change', async () => {
            const foto = input.files[0];
            if (!foto) return;
            input.value = '';
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(foto.type)) {
                error.textContent = 'Elegí una imagen JPG, PNG o WebP.';
                return;
            }
            const url = URL.createObjectURL(foto);
            try {
                await abrir(url);
            } finally {
                URL.revokeObjectURL(url);
            }
        });
    }
    porId('ajustar-foto').onclick = () => abrir(vista || anterior);
    dialogo.addEventListener('close', () => {
        carga++;
        imagen = null;
        arrastre = null;
    });
    rango.oninput = dibujar;
    porId('rotar-foto').onclick = () => {
        giro = (giro + 1) % 4;
        [x, y] = [-y, x];
        dibujar();
    };
    lienzo.onpointerdown = (evento) => {
        if (!evento.isPrimary) return;
        lienzo.setPointerCapture(evento.pointerId);
        arrastre = { id: evento.pointerId, x: evento.clientX, y: evento.clientY };
    };
    lienzo.onpointermove = (evento) => {
        if (arrastre?.id !== evento.pointerId) return;
        const escala = lado / lienzo.getBoundingClientRect().width;
        x += (evento.clientX - arrastre.x) * escala;
        y += (evento.clientY - arrastre.y) * escala;
        arrastre.x = evento.clientX;
        arrastre.y = evento.clientY;
        dibujar();
    };
    lienzo.onlostpointercapture = () => {
        arrastre = null;
    };
    lienzo.onkeydown = (evento) => {
        const paso = { ArrowRight: [12, 0], ArrowLeft: [-12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[
            evento.key
        ];
        if (!paso) return;
        evento.preventDefault();
        x += paso[0];
        y += paso[1];
        dibujar();
    };

    function cambiar(blob, quitar) {
        carga++;
        if (vista) URL.revokeObjectURL(vista);
        archivo = blob;
        vista = blob ? URL.createObjectURL(blob) : '';
        form.elements.quitar_avatar.value = quitar && anterior ? '1' : '0';
        error.textContent = '';
        actualizar();
    }
    usar.onclick = () => {
        const turno = carga;
        usar.disabled = true;
        lienzo.toBlob(
            (blob) => {
                if (turno !== carga || !dialogo.open) return;
                if (!blob || blob.size > 5 * 1024 * 1024) {
                    dialogo.querySelector('[role=alert]').textContent =
                        'No se pudo comprimir la foto. Elegí otra imagen.';
                    usar.disabled = false;
                    return;
                }
                dialogo.close();
                cambiar(blob, false);
            },
            'image/webp',
            0.88
        );
    };
    porId('quitar-foto').onclick = () => cambiar(null, true);
    return {
        restaurar: () => cambiar(null, false),
        get cambio() {
            return !!archivo || form.elements.quitar_avatar.value === '1';
        },
        mostrar(nombre) {
            const url = form.elements.quitar_avatar.value === '1' ? null : vista || anterior;
            for (const img of document.querySelectorAll('[data-avatar]')) {
                img.hidden = !url;
                if (url && img.getAttribute('src') !== url) img.src = url;
                if (!url) img.removeAttribute('src');
            }
            for (const inicial of document.querySelectorAll('[data-inicial]')) {
                inicial.hidden = !!url;
                inicial.textContent = (Array.from(nombre)[0] || '?').toLocaleUpperCase('es-UY');
            }
            porId('quitar-foto').hidden = porId('ajustar-foto').hidden = !url;
            return archivo ? 'Nueva foto' : url ? 'Foto actual' : 'Inicial del nombre';
        },
        adjuntar(datos) {
            datos.delete('avatar');
            if (archivo)
                datos.append(
                    'avatar',
                    archivo,
                    archivo.type === 'image/webp' ? 'perfil.webp' : 'perfil.png'
                );
        },
    };
}
