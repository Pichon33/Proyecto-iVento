'use strict';

// Una página a 216 ppp. Los offsets del PDF incluyen el JPEG y los trazos opcionales.
function pdfImagen(jpeg, ancho, alto, trazos = '') {
    const bloques = [];
    let bytes = 0;
    const posiciones = [];
    const encoder = new TextEncoder();
    function agregar(parte) {
        const buffer = typeof parte === 'string' ? encoder.encode(parte) : parte;
        bloques.push(buffer);
        bytes += buffer.length;
    }
    function objeto(n, ...partes) {
        posiciones.push(bytes);
        agregar(n + ' 0 obj\n');
        partes.forEach(agregar);
        agregar('\nendobj\n');
    }
    agregar('%PDF-1.4\n');
    objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    objeto(
        3,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ancho / 3} ${alto / 3}] /Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R >>`
    );
    objeto(
        4,
        `<< /Type /XObject /Subtype /Image /Width ${ancho} /Height ${alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
        jpeg,
        '\nendstream'
    );
    const comandos = `q 0.33333333 0 0 0.33333333 0 0 cm\nq ${ancho} 0 0 ${alto} 0 0 cm /Ticket Do Q\n0 g\n${trazos}Q\n`;
    objeto(5, `<< /Length ${comandos.length} >>\nstream\n${comandos}endstream`);
    const xref = bytes;
    agregar('xref\n0 6\n0000000000 65535 f \n');
    for (const pos of posiciones) agregar(String(pos).padStart(10, '0') + ' 00000 n \n');
    agregar(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(bloques, { type: 'application/pdf' });
}
