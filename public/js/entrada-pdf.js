'use strict';

// La misma matriz, generada sin servicios externos, se usa en pantalla y en el PDF.
function matrizEntrada(token) {
    const qr = qrcode(0, 'M');
    qr.addData('ivento:' + token);
    qr.make();
    return qr;
}

// Una página con la imagen de la entrada y el QR vectorial en negro puro.
function paginaEntrada(jpeg, alto, matriz, yQR) {
    const ancho = 1080;
    const n = matriz.getModuleCount(),
        paso = Math.floor(780 / (n + 8)),
        x = (ancho - n * paso) / 2;
    let comandos = '';
    for (let fila = 0; fila < n; fila++) {
        for (let col = 0; col < n; col++) {
            if (!matriz.isDark(fila, col)) continue;
            const inicio = col;
            while (col + 1 < n && matriz.isDark(fila, col + 1)) col++;
            comandos += `${x + inicio * paso} ${alto - yQR + (n / 2 - fila - 1) * paso} ${(col - inicio + 1) * paso} ${paso} re\n`;
        }
    }
    comandos += 'f\n';
    return pdfImagen(jpeg, ancho, alto, comandos);
}

function crearPdfEntrada(t, lienzo, logo) {
    const ctx = lienzo.getContext('2d');
    const ancho = 1080,
        margen = 66;
    function lineas(texto, fuente) {
        ctx.font = fuente;
        const resultado = [];
        let linea = '';
        for (const palabra of String(texto).trim().split(/\s+/)) {
            if (linea && ctx.measureText(linea + ' ' + palabra).width > ancho - margen * 2) {
                resultado.push(linea);
                linea = '';
            }
            if (linea) linea += ' ';
            for (const letra of palabra) {
                if (ctx.measureText(linea + letra).width > ancho - margen * 2) {
                    resultado.push(linea);
                    linea = '';
                }
                linea += letra;
            }
        }
        if (linea) resultado.push(linea);
        return resultado;
    }
    const titulo = lineas(t.titulo, 'bold 54px Arial');
    const lugar = lineas(lugarEntrada(t), '36px Arial');
    const corte = 368 + titulo.length * 64 + lugar.length * 48;
    const centro = corte + 415;
    lienzo.width = ancho;
    lienzo.height = corte + 1072;
    function texto(str, x, y, fuente, color = '#141424', alineacion = 'left') {
        ctx.fillStyle = color;
        ctx.textAlign = alineacion;
        ctx.font = fuente;
        ctx.fillText(str, x, y, ancho - 2 * margen);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ancho, lienzo.height);
    ctx.fillStyle = '#141421';
    ctx.fillRect(0, 0, ancho, 168);
    ctx.drawImage(logo, margen, 37, 306, 94);
    texto(
        'ENTRADA  ·  ' + String(t.id).padStart(6, '0'),
        ancho - margen,
        96,
        'bold 30px Arial',
        '#ffffff',
        'right'
    );
    ctx.fillStyle = '#7339d8';
    ctx.fillRect(0, 168, ancho, 10);
    titulo.forEach((linea, i) => texto(linea, margen, 260 + i * 64, 'bold 54px Arial'));
    const y = 272 + titulo.length * 64;
    texto(fechaCatalogo(t), margen, y, 'bold 38px Arial', '#6128be');
    lugar.forEach((linea, i) => texto(linea, margen, y + 60 + i * 48, '36px Arial', '#414155'));
    ctx.fillStyle = '#ccc9df';
    for (let x = margen; x < ancho - margen; x += 32) ctx.fillRect(x, corte, 17, 3);
    texto(t.token, ancho / 2, centro + 435, '30px monospace', '#37374c', 'center');
    texto(importeEntrada(t), ancho / 2, centro + 512, 'bold 32px Arial', '#6128be', 'center');
    texto(
        'Uso único. Mostrá este código solo al personal de acceso.',
        ancho / 2,
        centro + 574,
        '30px Arial',
        '#414155',
        'center'
    );
    texto(
        'Consultá en iVento si hubo cambios antes de salir.',
        ancho / 2,
        centro + 615,
        '28px Arial',
        '#53536b',
        'center'
    );
    const base64 = lienzo.toDataURL('image/jpeg', 0.97).split(',')[1];
    return paginaEntrada(
        Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
        lienzo.height,
        matrizEntrada(t.token),
        centro
    );
}
