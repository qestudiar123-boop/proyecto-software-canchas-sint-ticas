// Arma la dirección del Web Checkout de Wompi con los datos que entrega la API.
// La firma de integridad ya viene calculada por el servidor: el secreto nunca llega al navegador.
export function urlCheckoutWompi(wompi, urlRetorno) {
  const partes = [
    ['public-key', wompi.llave_publica],
    ['currency', wompi.moneda],
    ['amount-in-cents', String(wompi.monto_en_centavos)],
    ['reference', wompi.referencia],
    ['signature:integrity', wompi.firma_integridad],
    ['redirect-url', urlRetorno],
  ];
  return `https://checkout.wompi.co/p/?${partes.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

// Se separa en un objeto para poder sustituirlo en las pruebas
export const navegador = {
  ir(url) {
    window.location.assign(url);
  },
};
