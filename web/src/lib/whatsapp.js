import { fechaLarga } from './fechas.js';

// Enlace para invitar al equipo por WhatsApp con los datos del partido
export function urlWhatsApp({ cancha, fecha, hora_inicio, hora_fin, negocio }) {
  const texto = `¡Jugamos! ${cancha}, ${fechaLarga(fecha)}, de ${hora_inicio} a ${hora_fin}. Reservado en ${negocio}.`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}
