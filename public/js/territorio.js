'use strict';

// El mismo anillo que comprueba PHP, sin enviar la posición del usuario a un geocodificador.
let frontera, solicitudFrontera;
function cargarUruguay() {
    solicitudFrontera ??= fetch('public/data/uruguay.geojson')
        .then((r) => {
            if (!r.ok) throw Error('No se pudo cargar el límite de Uruguay.');
            return r.json();
        })
        .then((datos) => (frontera = datos.features[0].geometry.coordinates[0]))
        .catch((error) => {
            solicitudFrontera = null;
            throw error;
        });
    return solicitudFrontera;
}
function dentroDeUruguay([lat, lng], anterior) {
    if (!frontera || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    let dentro = false;
    const [y, x] = anterior || [lat, lng];
    const minY = Math.min(y, lat),
        maxY = Math.max(y, lat),
        minX = Math.min(x, lng),
        maxX = Math.max(x, lng);
    let [a, b] = frontera[0];
    for (let i = 1; i < frontera.length; i++) {
        const [c, d] = frontera[i];
        if (b > lat !== d > lat && lng < a + ((lat - b) * (c - a)) / (d - b)) dentro = !dentro;
        if (
            anterior &&
            !(
                (b < minY && d < minY) ||
                (b > maxY && d > maxY) ||
                (a < minX && c < minX) ||
                (a > maxX && c > maxX)
            )
        ) {
            const ladoA = (lng - x) * (b - y) - (lat - y) * (a - x),
                ladoB = (lng - x) * (d - y) - (lat - y) * (c - x);
            const ladoC = (c - a) * (y - b) - (d - b) * (x - a),
                ladoD = (c - a) * (lat - b) - (d - b) * (lng - a);
            if (ladoA * ladoB <= 0 && ladoC * ladoD <= 0) return false;
        }
        a = c;
        b = d;
    }
    return dentro;
}
