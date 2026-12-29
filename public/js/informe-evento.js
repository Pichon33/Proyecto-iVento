'use strict';

function csvEstadisticas(d, r, a) {
    const e = d.evento;
    const filas = [
        ['iVento', 'Estadísticas del evento'],
        ['Evento', e.titulo],
        ['Fecha del evento', e.fecha],
        ['Ciudad', e.ciudad],
        ['Informe al', d.hoy],
        ['Zona horaria', 'Uruguay'],
        [],
        ['Totales del evento', 'Valor'],
        ['Visitas por sesión y día', d.visitas],
        ['Guardados actuales', d.guardados],
        ['Anotados', r.anotados],
        ['En espera', r.espera],
        ['Interesados', r.interesados],
        ['Entradas emitidas', r.emitidas],
        ['Entradas gratuitas', d.entradas.gratis],
        ['Entradas validadas', r.validadas],
        ['Asistencia con entrada (%)', r.porcentaje === null ? '' : Number(r.porcentaje.toFixed(2))],
        ['Importe de demostración (UYU, sin cobros)', d.entradas.importe],
        ['Valoración media', r.votos ? Number(r.promedio.toFixed(2)) : ''],
        ['Descuentos registrados (UYU)', r.ahorro.toFixed(2)],
        ['Usos sin importe histórico', r.anteriores],
        ['Cantidad de valoraciones', r.votos],
        [],
        ['Estrellas', 'Votos'],
        ...r.estrellas,
        [],
        [
            'Cupón',
            'Estado',
            'Descuento (%)',
            'Usos',
            'Límite',
            'Disponibles',
            'Vencimiento',
            'Utilización (%)',
            'Descuentos registrados (UYU)',
            'Usos con importe registrado',
        ],
        ...d.cupones.map((c) => [
            c.codigo,
            c.estado,
            c.descuento,
            c.usos,
            c.max_usos ?? 'Sin límite',
            c.estado !== 'Activo'
                ? 0
                : c.max_usos === null
                  ? 'Sin límite'
                  : Math.max(0, c.max_usos - c.usos),
            c.vence,
            c.utilizacion,
            c.ahorro,
            c.registrados,
        ]),
        [],
        ['Actividad desde', a.principio, 'Hasta', a.fin],
        ['Día', 'Visitas', 'Entradas emitidas', 'Ingresos'],
        ...a.fechas.map((f) => [f.dia, f.visitas, f.emisiones, f.ingresos]),
        [],
        ['Hora en Uruguay', 'Ingresos del período'],
        ...a.series.ingresos.map((h) => [h.etiqueta, h.n]),
    ];
    const campo = (v) => {
        let t = String(v ?? '');
        if (/^\s*[=+@\-\t\r\n]/u.test(t)) t = "'" + t;
        return '"' + t.replaceAll('"', '""') + '"';
    };
    return '\uFEFF' + filas.map((f) => f.map(campo).join(',')).join('\r\n') + '\r\n';
}

// El informe comparte el generador PDF de las entradas. Solo incluye datos agregados.
function pdfEstadisticas(d, r, a, lienzo, logo) {
    lienzo.width = 1785;
    lienzo.height = 2526;
    const ctx = lienzo.getContext('2d');
    ctx.scale(1.5, 1.5);
    const tinta = '#19192b',
        gris = '#50556c',
        violeta = '#6b34c9',
        fondo = '#f3f4fb';
    function caja(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    }
    function texto(valor, x, y, tam = 22, color = tinta, ancho = 1062, negrita = false, alinear = 'left') {
        ctx.font = (negrita ? 'bold ' : '') + tam + 'px Arial, sans-serif';
        ctx.textAlign = alinear;
        ctx.fillStyle = color;
        ctx.fillText(String(valor), x, y, ancho);
    }
    function barra(x, y, w, h, fraccion, color) {
        caja(x, y, w, h, '#e3e5f1');
        caja(x, y, w * fraccion, h, color);
    }
    function grafico(x, y, ancho, clave, color) {
        const serie = a.series[clave],
            max = serie.reduce((m, v) => Math.max(v.n, m), 0);
        const total = serie.reduce((s, v) => s + v.n, 0);
        const unidad = clave === 'ingresos' ? 'por hora' : a.mensual ? 'por mes' : 'por día';
        texto(metricasInforme[clave] + ' ' + unidad, x, y, 21, tinta, ancho - 90, true);
        texto(numeroInforme(total), x + ancho, y, 23, color, 88, true, 'right');
        for (const h of [26, 86, 146]) caja(x, y + h, ancho, 1, '#d9ddeb');
        const paso = ancho / serie.length;
        for (const [i, v] of serie.entries()) {
            const alto = max ? (120 * v.n) / max : 0;
            const w = Math.min(23, paso * 0.72);
            caja(x + paso * (i + 0.5) - w / 2, y + 146 - alto, w, alto, color);
        }
        if (!max) texto('Sin registros', x + ancho / 2, y + 95, 19, gris, ancho, false, 'center');
        texto(serie[0].etiqueta, x, y + 175, 18, gris);
        if (serie.length > 1)
            texto(serie.at(-1).etiqueta, x + ancho, y + 175, 18, gris, ancho, false, 'right');
    }
    caja(0, 0, 1190, 1684, '#fff');
    caja(0, 0, 1190, 144, '#151523');
    ctx.drawImage(logo, 64, 38, 220, 68);
    texto('INFORME DE EVENTO', 1126, 68, 25, '#fff', 625, true, 'right');
    texto('Al ' + fechaInforme(d.hoy) + '  ·  Uruguay', 1126, 104, 20, '#c8c8dd', 625, false, 'right');
    const degradado = ctx.createLinearGradient(0, 0, 1190, 0);
    degradado.addColorStop(0, '#13c2e9');
    degradado.addColorStop(1, '#8138eb');
    caja(0, 144, 1190, 8, degradado);
    const e = d.evento;
    texto(e.titulo, 64, 222, 42, tinta, 1062, true);
    texto(
        [fechaInforme(e.fecha), e.hora.slice(0, 5), e.nombre_lugar, e.ciudad]
            .filter(Boolean)
            .join('   ·   '),
        64,
        266,
        23,
        gris
    );
    [
        ['Visitas', numeroInforme(d.visitas)],
        ['Guardados', numeroInforme(d.guardados)],
        ['Entradas', numeroInforme(r.emitidas)],
        ['Valoración', r.votos ? notaInforme(r) + ' / 5' : '—'],
    ].forEach(([nombre, valor], i) => {
        const x = 64 + 269 * i;
        caja(x, 302, 255, 120, fondo);
        texto(nombre, x + 18, 342, 21, gris);
        texto(valor, x + 18, 396, 40, violeta, 220, true);
    });
    texto('Rendimiento', 64, 491, 30, tinta, 480, true);
    texto('Valoraciones  ·  ' + r.votos, 632, 491, 30, tinta, 470, true);
    const filas = [
        ['Personas anotadas', r.anotados],
        ['En espera', r.espera],
        ['Entradas emitidas', r.emitidas],
        ['Entradas validadas', r.validadas],
        ['Asistencia con entrada', tasaInforme(r.porcentaje)],
    ];
    filas.forEach(([label, valor], i) => {
        const y = 546 + i * 48;
        texto(label, 64, y, 22, gris);
        texto(valor, 556, y, 23, tinta, 150, true, 'right');
        caja(64, y + 13, 492, 1, '#e4e4ee');
        const [n, v] = r.estrellas[i];
        texto(n + ' / 5', 632, y, 20, gris);
        barra(700, y - 15, 344, 14, r.votos ? v / r.votos : 0, '#ec9d13');
        texto(v, 1126, y, 22, tinta, 76, true, 'right');
    });
    texto('Actividad', 64, 835, 30, tinta, 500, true);
    texto(
        fechaInforme(a.principio) + '  –  ' + fechaInforme(a.fin),
        1126,
        835,
        22,
        gris,
        550,
        false,
        'right'
    );
    grafico(64, 900, 326, 'visitas', violeta);
    grafico(431, 900, 326, 'emisiones', '#087fa6');
    grafico(798, 900, 326, 'ingresos', '#7643d1');
    texto('Cupones y entradas', 64, 1176, 30, tinta, 700, true);
    const activos = d.cupones.filter((c) => c.estado === 'Activo').length;
    texto(
        [
            cantidadInforme(d.cupones.length, 'cupón', 'cupones'),
            cantidadInforme(activos, 'activo', 'activos'),
            cantidadInforme(r.usos, 'uso', 'usos'),
            cantidadInforme(d.entradas.gratis, 'entrada gratuita', 'entradas gratuitas'),
        ].join('  ·  '),
        64,
        1220,
        23,
        gris
    );
    texto(
        'Simulación sin cobros   ·   Importe $ ' +
            numeroInforme(d.entradas.importe, 2) +
            ' UYU   ·   Descuentos registrados $ ' +
            numeroInforme(r.ahorro, 2) +
            ' UYU',
        64,
        1259,
        22,
        violeta,
        1062,
        true
    );
    if (r.anteriores)
        texto(
            cantidadInforme(
                r.anteriores,
                'uso anterior sin importe registrado',
                'usos anteriores sin importe registrado'
            ),
            64,
            1290,
            18,
            gris
        );
    caja(64, 1310, 1062, 203, fondo);
    caja(64, 1310, 7, 203, violeta);
    texto('Lo más destacado', 94, 1358, 26, tinta, 900, true);
    consejosEstadisticas(d, r).forEach((linea, i) => texto(linea, 94, 1400 + 39 * i, 22, gris, 1000));
    texto(
        'Una visita por sesión y día. La asistencia se calcula sobre las entradas emitidas.',
        64,
        1578,
        20,
        gris
    );
    texto(
        'Solo los gráficos corresponden al período seleccionado. Las demás cifras son totales del evento.',
        64,
        1614,
        20,
        gris
    );
    const imagen = lienzo.toDataURL('image/jpeg', 0.95).split(',')[1];
    return pdfImagen(
        Uint8Array.from(atob(imagen), (c) => c.charCodeAt(0)),
        lienzo.width,
        lienzo.height
    );
}

async function descargarInforme(tipo, d, r, a) {
    let archivo;
    if (tipo === 'pdf') {
        const logo = new Image();
        logo.src = 'public/img/ivento-horizontal.png';
        await logo.decode();
        archivo = pdfEstadisticas(d, r, a, document.createElement('canvas'), logo);
    } else archivo = new Blob([csvEstadisticas(d, r, a)], { type: 'text/csv;charset=utf-8' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = 'iVento-estadisticas-' + d.evento.id_evento + '-' + d.hoy + '.' + tipo;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
}
