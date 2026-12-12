// Lógica de horarios: convierte las tarifas y las horas ocupadas en franjas de una hora
// que el cliente puede elegir. Es la misma lógica con la que la API calcula el valor:
// el precio por hora es el de la franja de tarifa donde EMPIEZA la reserva.
import { diaSemanaISO } from './fechas.js';

export const aMinutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

export const aHora = (minutos) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/**
 * Franjas de una hora de una cancha para un día.
 * @param tarifas  lista de /canchas/:id/tarifas
 * @param fecha    'YYYY-MM-DD'
 * @param ocupadas lista de /canchas/:id/disponibilidad (franjas ya reservadas)
 * @param ahora    { fecha, minutos } para marcar las horas de hoy que ya pasaron (opcional)
 * @returns [{ inicio, fin, valor, banda, estado: 'libre' | 'ocupada' | 'pasada' }]
 */
export function generarFranjas(tarifas, fecha, ocupadas = [], ahora = null) {
  const dia = diaSemanaISO(fecha);
  const bandas = tarifas
    .filter((t) => t.dia_semana === dia)
    .sort((a, b) => aMinutos(a.hora_inicio) - aMinutos(b.hora_inicio));
  const ocupado = ocupadas.map((o) => [aMinutos(o.hora_inicio), aMinutos(o.hora_fin)]);

  const franjas = [];
  bandas.forEach((banda, indiceBanda) => {
    for (let ini = aMinutos(banda.hora_inicio); ini + 60 <= aMinutos(banda.hora_fin); ini += 60) {
      const fin = ini + 60;
      const chocaConReserva = ocupado.some(([a, z]) => a < fin && z > ini);
      const yaPaso = ahora && ahora.fecha === fecha && ini < ahora.minutos;
      franjas.push({
        inicio: aHora(ini),
        fin: aHora(fin),
        valor: Number(banda.valor),
        banda: indiceBanda,
        estado: chocaConReserva ? 'ocupada' : yaPaso ? 'pasada' : 'libre',
      });
    }
  });
  return franjas;
}

/** Cuántas horas seguidas se pueden reservar desde una franja (misma banda de precio, todas libres). */
export function horasMaximas(franjas, indice, tope = 4) {
  const base = franjas[indice];
  if (!base || base.estado !== 'libre') return 0;
  let horas = 0;
  for (let i = indice; i < franjas.length && horas < tope; i++) {
    const f = franjas[i];
    if (f.banda !== base.banda || f.estado !== 'libre') break;
    if (i > indice && franjas[i - 1].fin !== f.inicio) break;
    horas++;
  }
  return horas;
}

/** Datos de la reserva para enviar a la API y mostrar el total. */
export function armarReserva(franjas, indice, horas) {
  const primera = franjas[indice];
  const ultima = franjas[indice + horas - 1];
  return {
    hora_inicio: primera.inicio,
    hora_fin: ultima.fin,
    horas,
    valorHora: primera.valor,
    total: primera.valor * horas,
  };
}

export function precioDesde(tarifas) {
  return tarifas.length ? Math.min(...tarifas.map((t) => Number(t.valor))) : null;
}

export const TIPOS = { futbol5: 'Fútbol 5', futbol7: 'Fútbol 7', futbol8: 'Fútbol 8' };
