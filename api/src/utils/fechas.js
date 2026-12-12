const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Fecha de hoy en Colombia, formato YYYY-MM-DD
function hoyBogota() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

function esFechaReal(texto) {
  if (!FECHA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

function diasEntre(desde, hasta) {
  return Math.round((new Date(`${hasta}T00:00:00Z`) - new Date(`${desde}T00:00:00Z`)) / 86400000) + 1;
}

module.exports = { hoyBogota, esFechaReal, diasEntre };
