'use strict';

// IndexedDB guarda también la portada como archivo, sin convertirla a texto.
let almacenPublicaciones;
function abrirBorradores() {
    return (almacenPublicaciones ??= new Promise((resolve, reject) => {
        const req = indexedDB.open('ivento-publicaciones', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('borradores');
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = () => reject(Error('No se pudo abrir el almacenamiento local.'));
    }));
}
async function borradorLocal(clave, accion, datos) {
    const db = await abrirBorradores();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('borradores', accion === 'get' ? 'readonly' : 'readwrite');
        const tabla = tx.objectStore('borradores');
        const req = accion === 'put' ? tabla.put(datos, clave) : tabla[accion](clave);
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
    });
}

// Las claves antiguas "usuario:nueva" y "usuario:id" siguen siendo válidas.
function claveNuevaPublicacion(valor) {
    return /^nueva-[a-f0-9]{24}$/.test(valor || '') ? valor : 'nueva';
}
async function misBorradoresLocales(usuario) {
    const db = await abrirBorradores();
    const prefijo = usuario + ':';
    return new Promise((resolve, reject) => {
        const tx = db.transaction('borradores', 'readonly');
        const cursor = tx
            .objectStore('borradores')
            .openCursor(IDBKeyRange.bound(prefijo, prefijo + '\uffff'));
        const lista = [];
        cursor.onsuccess = () => {
            const fila = cursor.result;
            if (!fila) return;
            const clave = fila.key.slice(prefijo.length);
            if (claveNuevaPublicacion(clave) === clave || /^[1-9]\d*$/.test(clave)) {
                const { campos, fecha } = fila.value;
                lista.push({ clave, fecha, titulo: campos?.titulo || 'Sin título' });
            }
            fila.continue();
        };
        tx.oncomplete = () => resolve(lista.sort((a, b) => b.fecha - a.fecha));
        tx.onabort = () => reject(tx.error);
    });
}

function prepararBorrador(form, clave, restaurado) {
    const estado = document.getElementById('estado-borrador');
    const quitar = document.getElementById('descartar-borrador');
    let activo = true,
        pendiente = false,
        timer,
        version = 0;
    const informar = (texto) => {
        estado.textContent = texto;
    };
    const fallo = () => informar('Sin guardado local. Mantené esta pestaña abierta.');
    if (restaurado === null) fallo();
    else if (restaurado) {
        informar('Borrador recuperado en este dispositivo');
        quitar.hidden = false;
    }
    async function guardar() {
        if (!activo || !pendiente) return;
        pendiente = false;
        const v = version;
        try {
            const campos = Object.fromEntries(new FormData(form));
            delete campos.imagen;
            await borradorLocal(clave, 'put', {
                campos,
                puntos: puntosEditor,
                portada: form.portada,
                fecha: Date.now(),
            });
            if (v !== version || !activo) return;
            informar('Borrador guardado en este dispositivo');
            quitar.hidden = false;
        } catch {
            fallo();
        }
    }
    form.actualizar = () => {
        form.previsualizar();
        if (!activo) return;
        version++;
        pendiente = true;
        informar('Guardando borrador…');
        clearTimeout(timer);
        timer = setTimeout(guardar, 450);
    };
    form.addEventListener('input', (ev) => {
        if (ev.target.type !== 'file') form.actualizar();
    });
    form.addEventListener('change', (ev) => {
        if (ev.target.type !== 'file') form.actualizar();
    });
    window.addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) guardar();
    });
    form.eliminarBorrador = async () => {
        activo = false;
        clearTimeout(timer);
        try {
            await borradorLocal(clave, 'delete');
        } catch {
            activo = true;
            fallo();
            return false;
        }
        return true;
    };
    quitar.onclick = async () => {
        if (!confirm('¿Descartar el borrador de este dispositivo y volver a los datos originales?')) return;
        if (await form.eliminarBorrador()) location.reload();
    };
}
