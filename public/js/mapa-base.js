'use strict';

// La aplicación y Leaflet usan [latitud, longitud]. MapLibre espera el orden inverso.
const aGL = ([lat, lng]) => [lng, lat];
const centroDe = (p) => [p.lat, p.lng];
const puntoDe = (e) => [e.lat, e.lng];

const gruposMapa = {
    musica: ['Música y fiestas', 'musica', '#8541ed'],
    feria: ['Ferias y gastronomía', 'tienda', '#dc7211'],
    deporte: ['Deportes', 'deporte', '#137ad5'],
    cultura: ['Cultura y naturaleza', 'cultura', '#098365'],
    juego: ['Tecnología y gaming', 'juego', '#d53987'],
};
function grupoMapa(e) {
    const icon = categoriaVisual(e.categoria).icono;
    return icon === 'tienda' ? 'feria' : icon;
}

const iconoMapa = (dibujo) =>
    `<svg class="size-5" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${dibujo}"/></svg>`;
const dibujosMapa = {
    capas: 'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    ampliar: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
    menos: 'M5 12h14',
    lista: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
    plegar: 'm15 6-6 6 6 6',
};
function controlMapa(id, nombre, ico, extra = '') {
    return `<button type="button" id="${id}" class="iv-map-control" title="${seguro(nombre)}" aria-label="${seguro(nombre)}" ${extra}>${dibujosMapa[ico] ? iconoMapa(dibujosMapa[ico]) : icono(ico)}</button>`;
}
const creditosMapa = `<div id="creditos-mapa" hidden><a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></div>`;

// Etiquetas nacionales de GeoNames. Se dibujan completas sobre el contorno.
const departamentosUY = [
    ['Artigas', -57, -30.58333],
    ['Canelones', -55.91667, -34.53333],
    ['Cerro Largo', -54.33333, -32.33333],
    ['Colonia', -57.66667, -34.16667],
    ['Durazno', -56.08333, -33.08333],
    ['Flores', -56.83333, -33.58333],
    ['Florida', -55.91667, -33.83333],
    ['Lavalleja', -55, -34],
    ['Maldonado', -54.83333, -34.58333],
    ['Montevideo', -56.2, -34.825],
    ['Paysandú', -57.25, -32.08333],
    ['Río Negro', -57.33333, -32.75],
    ['Rivera', -55.25, -31.5],
    ['Rocha', -54, -34],
    ['Salto', -57, -31.41667],
    ['San José', -56.75, -34.25],
    ['Soriano', -57.75, -33.5],
    ['Tacuarembó', -55.75, -32.08333],
    ['Treinta y Tres', -54.25, -33],
];

function estiloIVento(estilo, oscuro) {
    const fondo = oscuro ? '#101016' : '#f5f6fa';
    const agua = oscuro ? '#102a40' : '#b9dff5';
    const parque = oscuro ? '#17352d' : '#d9eddd';
    const principal = oscuro ? '#52546a' : '#c1cadd';
    for (const capa of estilo.layers) {
        const p = (capa.paint ??= {});
        if (capa.id === 'background') p['background-color'] = fondo;
        if (capa.id === 'water') p['fill-color'] = agua;
        if (capa.id === 'waterway') p['line-color'] = agua;
        if (['park', 'landuse_park', 'landcover_wood'].includes(capa.id)) p['fill-color'] = parque;
        if (capa.id === 'landcover_wood') delete p['fill-pattern'];
        if (capa.id === 'landuse_residential') p['fill-color'] = oscuro ? '#17171f' : '#dde3ed';
        if (capa.id === 'building') {
            p['fill-color'] = oscuro ? '#1d1e29' : '#e2e7f0';
            p['fill-outline-color'] = oscuro ? '#252736' : '#d3dbe8';
        }
        if (capa.id === 'highway_minor') {
            p['line-color'] = oscuro ? '#313342' : '#ffffff';
            p['line-width'] = ['interpolate', ['exponential', 1.4], ['zoom'], 12, 1.4, 15, 5, 19, 23];
        }
        if (/^highway_(major|motorway)/.test(capa.id) && capa.type === 'line') {
            p['line-color'] = capa.id.endsWith('casing') ? fondo : principal;
        }
        if (capa.type === 'symbol' && (capa.minzoom || 0) < 8) capa.minzoom = 8;
        if (capa.type !== 'symbol' || !capa.layout?.['text-field']) continue;
        if (
            ['transportation_name', 'place', 'water_name'].includes(capa['source-layer']) &&
            !capa.id.includes('shield')
        ) {
            capa.layout['text-field'] = [
                'coalesce',
                ['get', 'name:es'],
                ['get', 'name'],
                capa.layout['text-field'],
            ];
            p['text-color'] = oscuro ? '#c1c1d0' : '#525866';
            p['text-halo-color'] = fondo;
            p['text-halo-width'] = 1.35;
        }
        if (capa['source-layer'] === 'transportation_name' && capa.layout['symbol-placement'] === 'line') {
            capa.minzoom = Math.min(capa.minzoom || 12, 13);
            capa.layout['text-size'] = ['interpolate', ['linear'], ['zoom'], 12, 10, 15, 12, 18, 14];
            capa.layout['text-transform'] = 'none';
        }
    }
    estilo.layers = estilo.layers.filter((c) => !c.maxzoom || !c.minzoom || c.maxzoom > c.minzoom);
    return estilo;
}

function geometriaRecorridos(trazos) {
    const features = [];
    for (const { puntos, color, aviso, vertices } of trazos) {
        if (puntos.length >= 2)
            features.push({
                type: 'Feature',
                properties: { color, aviso },
                geometry: { type: 'LineString', coordinates: puntos.map(aGL) },
            });
        // El primer toque ya debe verse, aunque aún no haya un tramo.
        if (vertices)
            puntos.forEach((p, i) =>
                features.push({
                    type: 'Feature',
                    properties: { color, numero: i + 1 },
                    geometry: { type: 'Point', coordinates: aGL(p) },
                })
            );
    }
    return { type: 'FeatureCollection', features };
}

const pinEditor = { url: 'public/img/ivento-pin.png', titulo: 'Arrastrá para ajustar la ubicación' };
const limitesPais = [
    [-58.58, -35.05],
    [-53.1, -30.0],
];
const exteriorPais = [
    [-140, -79],
    [25, -79],
    [25, 40],
    [-140, 40],
    [-140, -79],
];

// Encuadrar el contorno completo en pantallas verticales y apaisadas.
// En Mercator cambia el alto proyectado de cada grado de latitud.
function marcoUruguay(contenedor) {
    const aspecto = contenedor.clientWidth / contenedor.clientHeight;
    if (!Number.isFinite(aspecto) || !aspecto) return limitesPais;
    const rad = Math.PI / 180;
    const proyectar = (lat) => Math.asinh(Math.tan(lat * rad)) / rad;
    const invertir = (y) => Math.atan(Math.sinh(y * rad)) / rad;
    const [[oeste, sur], [este, norte]] = limitesPais;
    const x = (oeste + este) / 2,
        y = (proyectar(sur) + proyectar(norte)) / 2;
    const alto = 0.65 * Math.max((este - oeste) / aspecto, proyectar(norte) - proyectar(sur));
    return [
        [x - alto * aspecto, invertir(y - alto)],
        [x + alto * aspecto, invertir(y + alto)],
    ];
}

// Una sola interfaz para la vista vectorial y el respaldo sin WebGL.
function baseVectorial(contenedor, centro, zoom, fallo, rueda) {
    const motor = new maplibregl.Map({
        container: contenedor,
        center: aGL(centro),
        zoom: zoom - 1,
        minZoom: 3,
        maxZoom: 18,
        maxBounds: marcoUruguay(contenedor),
        attributionControl: false,
        dragRotate: false,
        touchPitch: false,
        pitchWithRotate: false,
        locale: { 'Map.Title': 'Mapa interactivo', 'Marker.Title': 'Ubicación del evento' },
        renderWorldCopies: false,
        scrollZoom: rueda,
        style: null,
    });
    motor.touchZoomRotate.disableRotation();
    motor.keyboard.disableRotation();
    // El margen extra permite ver el país completo pero no perderlo al arrastrar.
    motor.on('moveend', () => {
        const { lng, lat } = motor.getCenter();
        const [[o, s], [e, n]] = limitesPais;
        if (lng < o - 1e-6 || lng > e + 1e-6 || lat < s - 1e-6 || lat > n + 1e-6) {
            motor.setCenter([Math.min(e, Math.max(o, lng)), Math.min(n, Math.max(s, lat))]);
        }
    });
    motor.on('styleimagemissing', ({ id }) => {
        if (id !== 'circle-11' || motor.hasImage(id)) return;
        const data = new Uint8Array(11 * 11 * 4);
        for (let i = 0; i < 121; i++) {
            const d = Math.hypot((i % 11) - 5, Math.floor(i / 11) - 5);
            data.set([165, 165, 185, Math.round(255 * Math.max(0, Math.min(1, 3.5 - d)))], i * 4);
        }
        motor.addImage(id, { width: 11, height: 11, data });
    });
    let peticion,
        listo = false,
        eliminado = false,
        estiloListo = false,
        errores = 0;
    const vigilancia = setTimeout(() => {
        if (!listo) fallo();
    }, 14000);
    motor.on('load', () => {
        listo = true;
        clearTimeout(vigilancia);
    });
    motor.on('error', (ev) => {
        if (eliminado) return;
        console.warn('Mapa vectorial', ev.error?.message);
        if ((!listo && !ev.tile) || ++errores >= 5) fallo();
    });
    motor.on('idle', () => {
        errores = 0;
    });
    motor.on('webglcontextlost', fallo);
    async function tema() {
        peticion?.abort();
        const solicitud = (peticion = new AbortController());
        const oscuro = document.documentElement.dataset.tema === 'oscuro';
        try {
            const r = await fetch(
                'https://tiles.openfreemap.org/styles/' + (oscuro ? 'dark' : 'positron'),
                { signal: solicitud.signal }
            );
            if (!r.ok) throw Error('Estilo no disponible');
            const estilo = estiloIVento(await r.json(), oscuro);
            if (!solicitud.signal.aborted) {
                estiloListo = false;
                motor.setStyle(estilo, { diff: false });
            }
        } catch (e) {
            if (!solicitud.signal.aborted) fallo();
        }
    }
    tema();
    document.addEventListener('ivento:tema', tema);
    let trazos = [];
    function rutas() {
        if (!estiloListo) return;
        const capa = motor.getSource('iv-recorridos');
        if (!trazos.length && !capa) return;
        const data = geometriaRecorridos(trazos);
        if (capa) return capa.setData(data);
        motor.addSource('iv-recorridos', { type: 'geojson', data });
        motor.addLayer({
            id: 'iv-lineas',
            type: 'line',
            source: 'iv-recorridos',
            filter: ['==', ['geometry-type'], 'LineString'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-opacity': 0.9 },
        });
        if (trazos.some((t) => t.vertices))
            motor.addLayer({
                id: 'iv-vertices',
                type: 'circle',
                source: 'iv-recorridos',
                filter: ['==', ['geometry-type'], 'Point'],
                paint: {
                    'circle-color': ['get', 'color'],
                    'circle-radius': 5,
                    'circle-stroke-color': '#fff',
                    'circle-stroke-width': 2,
                },
            });
    }
    let contorno;
    function mascara() {
        if (!estiloListo || !contorno || motor.getLayer('iv-exterior')) return;
        const color = document.documentElement.dataset.tema === 'oscuro' ? '#102a40' : '#b9dff5';
        motor.addLayer({
            id: 'iv-exterior',
            type: 'fill',
            source: {
                type: 'geojson',
                tolerance: 0.05,
                maxzoom: 17,
                data: { type: 'Polygon', coordinates: [exteriorPais, contorno] },
            },
            paint: { 'fill-color': color },
        });
        motor.addSource('iv-limite', {
            type: 'geojson',
            tolerance: 0.05,
            maxzoom: 17,
            data: { type: 'LineString', coordinates: contorno },
        });
        for (const [id, grosor, opacidad] of [
            ['halo', 5, 0.16],
            ['borde', 1.6, 0.95],
        ]) {
            motor.addLayer({
                id: 'iv-' + id,
                type: 'line',
                source: 'iv-limite',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color':
                        document.documentElement.dataset.tema === 'oscuro' ? '#78c6ee' : '#3474aa',
                    'line-opacity': opacidad,
                    'line-width': [
                        'interpolate',
                        ['linear'],
                        ['zoom'],
                        5,
                        grosor * 0.76,
                        12,
                        grosor,
                        17,
                        grosor * 1.25,
                    ],
                },
            });
        }
        const oscuro = document.documentElement.dataset.tema === 'oscuro';
        motor.addLayer({
            id: 'iv-departamentos',
            type: 'symbol',
            maxzoom: 8,
            source: {
                type: 'geojson',
                data: {
                    type: 'FeatureCollection',
                    features: departamentosUY.map(([nombre, lng, lat]) => ({
                        type: 'Feature',
                        geometry: { type: 'Point', coordinates: [lng, lat] },
                        properties: { nombre },
                    })),
                },
            },
            layout: {
                'text-field': ['get', 'nombre'],
                'text-font': ['Noto Sans Regular'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 8, 14],
                'text-padding': 2,
                'text-max-width': 6,
                'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'],
            },
            paint: {
                'text-color': oscuro ? '#d2d6e4' : '#384358',
                'text-halo-width': 1.3,
                'text-halo-color': oscuro ? '#101016' : '#f5f6fa',
            },
        });
    }
    cargarUruguay()
        .then((anillo) => {
            if (!eliminado) {
                contorno = anillo;
                mascara();
            }
        })
        .catch((error) => console.warn(error.message));
    motor.on('style.load', () => {
        estiloListo = true;
        mascara();
        rutas();
    });
    motor.on('click', (ev) => {
        if (!estiloListo || !motor.getLayer('iv-lineas') || ev.originalEvent.target.closest('.iv-map-pin'))
            return;
        const linea = motor
            .queryRenderedFeatures(ev.point, { layers: ['iv-lineas'] })
            .find((f) => f.properties.aviso);
        if (linea) new maplibregl.Popup().setLngLat(ev.lngLat).setHTML(linea.properties.aviso).addTo(motor);
    });
    return {
        centro: () => centroDe(motor.getCenter()),
        zoom: () => motor.getZoom() + 1,
        ver: (p, z) => motor.easeTo({ center: aGL(p), zoom: z - 1, duration: 450 }),
        encuadrar: (puntos) => {
            const limites = new maplibregl.LngLatBounds();
            puntos.forEach((p) => limites.extend(aGL(p)));
            motor.fitBounds(limites, {
                padding: { left: 32, top: 36, bottom: 44, right: 72 },
                maxZoom: 15,
                duration: 0,
            });
        },
        clic: (fn) => {
            motor.on('click', (ev) => {
                if (!ev.originalEvent.target.closest('.iv-brand-pin')) fn(centroDe(ev.lngLat));
            });
            // Conservar la numeración de los puntos al pasar el cursor en el editor.
            motor.on('mousemove', (ev) => {
                if (!estiloListo || !motor.getLayer('iv-vertices')) return;
                const [punto] = motor.queryRenderedFeatures(ev.point, { layers: ['iv-vertices'] });
                motor.getCanvas().title = punto ? 'Punto ' + punto.properties.numero : '';
            });
        },
        dobleClic: (activo) => (activo ? motor.doubleClickZoom.enable() : motor.doubleClickZoom.disable()),
        limites: () => motor.getBounds().toArray().flat(),
        proyectar: (p) => motor.project(aGL(p)),
        mover: (fn) => motor.on('moveend', fn),
        pais: () =>
            motor.fitBounds(limitesPais, {
                padding: { top: 22, right: 52, bottom: 26, left: 18 },
                duration: 500,
            }),
        ajustar: () => {
            motor.resize();
            motor.setMaxBounds(marcoUruguay(contenedor));
        },
        pin: (p, el) => {
            const m = new maplibregl.Marker({ element: el, anchor: 'center' })
                .setLngLat(aGL(p))
                .addTo(motor);
            return () => m.remove();
        },
        pinMovil: (p, alMover) => {
            const el = document.createElement('img');
            el.src = pinEditor.url;
            el.width = el.height = 72;
            el.draggable = false;
            el.className = 'iv-brand-pin';
            el.alt = 'Ubicación del evento';
            el.title = pinEditor.titulo;
            el.setAttribute('role', 'img');
            el.setAttribute('aria-label', el.alt);
            // La punta del pin está en (36, 64) dentro del PNG de 72 px.
            const m = new maplibregl.Marker({ element: el, offset: [0, -28], draggable: true })
                .setLngLat(aGL(p))
                .addTo(motor);
            m.on('dragend', () => alMover(centroDe(m.getLngLat())));
            return {
                quitar: () => m.remove(),
                ubicar: (p) => m.setLngLat(aGL(p)),
                editable: (activo) => m.setDraggable(activo),
            };
        },
        recorridos: (lineas) => {
            trazos = lineas;
            rutas();
        },
        destruir: () => {
            eliminado = true;
            clearTimeout(vigilancia);
            peticion?.abort();
            document.removeEventListener('ivento:tema', tema);
            motor.off('webglcontextlost', fallo);
            motor.remove();
        },
    };
}

function baseClasica(contenedor, centro, zoom, rueda) {
    const motor = L.map(contenedor, {
        zoomControl: false,
        scrollWheelZoom: rueda,
        minZoom: 5,
        maxZoom: 19,
        maxBounds: limitesPais.map(aGL),
        maxBoundsViscosity: 1,
    }).setView(centro, Math.round(zoom));
    let eliminado = false;
    cargarUruguay()
        .then((anillo) => {
            if (eliminado) return;
            L.polygon([exteriorPais.map(aGL), anillo.map(aGL)], {
                interactive: false,
                stroke: false,
                fillOpacity: 1,
                className: 'iv-outside-country',
                smoothFactor: 0.2,
            })
                .addTo(motor)
                .bringToBack();
            L.polyline(anillo.map(aGL), {
                interactive: false,
                color: '#559fce',
                weight: 1.8,
                smoothFactor: 0.2,
            }).addTo(motor);
        })
        .catch((error) => console.warn(error.message));
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
    }).addTo(motor);
    const trazos = L.layerGroup().addTo(motor);
    return {
        centro: () => centroDe(motor.getCenter()),
        zoom: () => motor.getZoom(),
        ver: (p, z) => motor.setView(p, Math.round(z)),
        encuadrar: (puntos) =>
            motor.fitBounds(puntos, {
                paddingTopLeft: [32, 36],
                paddingBottomRight: [72, 44],
                maxZoom: 16,
                animate: false,
            }),
        clic: (fn) => motor.on('click', (ev) => fn(centroDe(ev.latlng))),
        dobleClic: (activo) => (activo ? motor.doubleClickZoom.enable() : motor.doubleClickZoom.disable()),
        limites: () => {
            const b = motor.getBounds();
            return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
        },
        proyectar: (p) => motor.latLngToContainerPoint(p),
        mover: (fn) => motor.on('moveend', fn),
        pais: () => motor.fitBounds(limitesPais.map(aGL), { padding: [16, 16] }),
        ajustar: () => {
            motor.invalidateSize({ pan: true, animate: false });
            motor.setMinZoom(motor.getBoundsZoom(limitesPais.map(aGL), false, [32, 32]));
        },
        pin: (p, el) => {
            const icon = L.divIcon({ className: '', html: el, iconSize: [40, 40], iconAnchor: [20, 20] });
            const m = L.marker(p, { icon, keyboard: false, interactive: false }).addTo(motor);
            return () => m.remove();
        },
        pinMovil: (p, alMover) => {
            const icon = L.icon({
                iconUrl: pinEditor.url,
                iconSize: [72, 72],
                iconAnchor: [36, 64],
                className: 'iv-brand-pin',
            });
            const m = L.marker(p, {
                icon,
                draggable: true,
                autoPan: true,
                alt: 'Ubicación del evento',
                title: pinEditor.titulo,
            }).addTo(motor);
            m.on('dragend', () => alMover(centroDe(m.getLatLng())));
            return {
                quitar: () => m.remove(),
                ubicar: (p) => m.setLatLng(p),
                editable: (activo) => (activo ? m.dragging.enable() : m.dragging.disable()),
            };
        },
        recorridos: (lineas) => {
            trazos.clearLayers();
            for (const { puntos, color, aviso, vertices } of lineas) {
                if (puntos.length >= 2) {
                    const linea = L.polyline(puntos, { color, weight: 4 }).addTo(trazos);
                    if (aviso) linea.bindPopup(aviso);
                }
                if (vertices)
                    puntos.forEach((p, i) =>
                        L.circleMarker(p, {
                            radius: 5,
                            color: '#fff',
                            weight: 2,
                            fillColor: color,
                            fillOpacity: 1,
                        })
                            .bindTooltip('Punto ' + (i + 1))
                            .addTo(trazos)
                    );
            }
        },
        destruir: () => {
            eliminado = true;
            motor.remove();
        },
    };
}

// Si cambia el motor, la vista se conserva y cada pantalla reconstruye sus capas.
function montarMapa(lienzo, centro, zoom, conectar, { rueda = true, desconectar } = {}) {
    let base,
        vector = true,
        eliminado = false;
    const creditos = document.getElementById('creditos-mapa');
    function respaldo() {
        if (!vector || eliminado) return;
        vector = false;
        const punto = base?.centro() || centro,
            nivel = base?.zoom() || zoom;
        if (base) {
            desconectar?.();
            base.destruir();
        }
        lienzo.replaceChildren();
        creditos.hidden = true;
        base = baseClasica(lienzo, punto, nivel, rueda);
        conectar(base);
    }
    try {
        if (typeof maplibregl !== 'undefined') {
            base = baseVectorial(lienzo, centro, zoom, () => queueMicrotask(respaldo), rueda);
        }
    } catch (error) {
        console.warn('Se usará el mapa clásico', error.message);
    }
    if (base) {
        creditos.hidden = false;
        conectar(base);
    } else respaldo();

    function ajustar() {
        if (!eliminado && lienzo.clientWidth && lienzo.clientHeight) base.ajustar();
    }
    const observador = new ResizeObserver(ajustar);
    observador.observe(lienzo);
    return {
        ajustar,
        destruir() {
            eliminado = true;
            observador.disconnect();
            desconectar?.();
            base.destruir();
        },
    };
}

function marcoMapa(id, etiqueta) {
    return `<div id="${id}" class="iv-map-local" role="group" aria-label="${seguro(etiqueta)}">
        <div class="iv-map-canvas"></div>
        <div class="iv-map-tools">
            ${controlMapa(id + '-centrar', 'Volver a la ubicación', 'pin')}
            ${controlMapa(id + '-mas', 'Acercar', 'mas')}
            ${controlMapa(id + '-menos', 'Alejar', 'menos')}
        </div>
        ${creditosMapa}
    </div>`;
}

function mapaIncrustado(id, centro, zoom, conectar, rueda = false) {
    const lienzo = document.getElementById(id).querySelector('.iv-map-canvas');
    return montarMapa(
        lienzo,
        centro,
        zoom,
        (base) => {
            const centrar = conectar(base);
            document.getElementById(id + '-centrar').onclick = centrar;
            document.getElementById(id + '-mas').onclick = () =>
                base.ver(base.centro(), Math.min(19, base.zoom() + 1));
            document.getElementById(id + '-menos').onclick = () =>
                base.ver(base.centro(), Math.max(4, base.zoom() - 1));
        },
        { rueda }
    );
}
