'use strict';
// El fotograma se procesa en el dispositivo y nunca se envía a la API.
importScripts('../assets/jsqr/dist/jsQR.js');
self.onmessage = ({ data }) => {
    const qr = jsQR(data.data, data.width, data.height, { inversionAttempts: 'dontInvert' });
    self.postMessage(qr?.data ?? null);
};
