// Fecha de hoy en el equipo del usuario, formato YYYY-MM-DD
export function hoyLocal() {
  return new Date().toLocaleDateString('en-CA');
}

// Momento actual, para saber qué horas de hoy ya pasaron
export function ahoraLocal() {
  const ahora = new Date();
  return { fecha: hoyLocal(), minutos: ahora.getHours() * 60 + ahora.getMinutes() };
}

// 1 = lunes ... 7 = domingo (igual que las tarifas de la API)
export function diaSemanaISO(fecha) {
  const dia = new Date(`${fecha}T12:00:00`).getDay();
  return dia === 0 ? 7 : dia;
}

export const NOMBRES_DIA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// "2026-12-19" -> "sábado 19 de diciembre"
export function fechaLarga(fecha) {
  return new Date(`${fecha}T12:00:00`)
    .toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(',', '');
}

export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toLocaleDateString('en-CA');
}
