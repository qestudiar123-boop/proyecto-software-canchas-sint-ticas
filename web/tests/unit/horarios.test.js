import { describe, it, expect } from 'vitest';
import { generarFranjas, horasMaximas, armarReserva, precioDesde, aMinutos, aHora } from '../../src/lib/horarios.js';
import { diaSemanaISO, sumarDias } from '../../src/lib/fechas.js';
import { pesos } from '../../src/lib/dinero.js';

// 2026-12-21 es lunes y 2026-12-26 es sábado
const LUNES = '2026-12-21';
const SABADO = '2026-12-26';
const tarifas = [
  { dia_semana: 1, hora_inicio: '06:00', hora_fin: '18:00', valor: 60000 },
  { dia_semana: 1, hora_inicio: '18:00', hora_fin: '23:00', valor: 80000 },
  { dia_semana: 6, hora_inicio: '08:00', hora_fin: '12:00', valor: 70000 },
];

describe('fechas y dinero', () => {
  it('calcula el día de la semana como la API (1 lunes ... 7 domingo)', () => {
    expect(diaSemanaISO(LUNES)).toBe(1);
    expect(diaSemanaISO(SABADO)).toBe(6);
    expect(diaSemanaISO('2026-12-27')).toBe(7);
  });
  it('suma días cruzando de mes', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('da formato de pesos colombianos', () => {
    expect(pesos(80000)).toMatch(/80\.000/);
    expect(pesos(80000)).toContain('$');
  });
  it('convierte entre minutos y horas', () => {
    expect(aMinutos('19:30')).toBe(1170);
    expect(aHora(1170)).toBe('19:30');
    expect(aHora(360)).toBe('06:00');
  });
});

describe('generarFranjas', () => {
  it('crea una franja por hora según las tarifas del día', () => {
    const f = generarFranjas(tarifas, LUNES);
    expect(f).toHaveLength(17); // de 06:00 a 23:00
    expect(f[0]).toMatchObject({ inicio: '06:00', fin: '07:00', valor: 60000, estado: 'libre' });
    expect(f[12]).toMatchObject({ inicio: '18:00', valor: 80000 });
  });

  it('usa solo las tarifas del día elegido', () => {
    expect(generarFranjas(tarifas, SABADO)).toHaveLength(4);
    expect(generarFranjas(tarifas, '2026-12-22')).toHaveLength(0); // martes sin tarifas
  });

  it('marca las horas ocupadas, aunque la reserva dure varias horas', () => {
    const f = generarFranjas(tarifas, LUNES, [{ hora_inicio: '19:00', hora_fin: '21:00' }]);
    const estado = (hora) => f.find((x) => x.inicio === hora).estado;
    expect(estado('18:00')).toBe('libre');
    expect(estado('19:00')).toBe('ocupada');
    expect(estado('20:00')).toBe('ocupada');
    expect(estado('21:00')).toBe('libre'); // una reserva que termina a las 21:00 no ocupa esa hora
  });

  it('marca como pasadas las horas de hoy que ya empezaron, pero no las de otros días', () => {
    const ahora = { fecha: LUNES, minutos: 10 * 60 + 30 }; // 10:30
    const f = generarFranjas(tarifas, LUNES, [], ahora);
    expect(f.find((x) => x.inicio === '10:00').estado).toBe('pasada');
    expect(f.find((x) => x.inicio === '11:00').estado).toBe('libre');
    const otroDia = generarFranjas(tarifas, LUNES, [], { fecha: '2026-12-20', minutos: 23 * 60 });
    expect(otroDia.every((x) => x.estado === 'libre')).toBe(true);
  });

  it('una reserva ocupada tiene prioridad sobre una hora pasada', () => {
    const f = generarFranjas(tarifas, LUNES, [{ hora_inicio: '07:00', hora_fin: '08:00' }], { fecha: LUNES, minutos: 12 * 60 });
    expect(f.find((x) => x.inicio === '07:00').estado).toBe('ocupada');
  });
});

describe('horasMaximas', () => {
  const franjas = generarFranjas(tarifas, LUNES, [{ hora_inicio: '10:00', hora_fin: '11:00' }]);
  const indice = (hora) => franjas.findIndex((x) => x.inicio === hora);

  it('cuenta horas libres seguidas, con tope de 4', () => {
    expect(horasMaximas(franjas, indice('06:00'))).toBe(4);
    expect(horasMaximas(franjas, indice('08:00'))).toBe(2); // se corta con la reserva de las 10:00
    expect(horasMaximas(franjas, indice('09:00'))).toBe(1);
  });
  it('no deja pasar de una banda de precio a otra', () => {
    expect(horasMaximas(franjas, indice('17:00'))).toBe(1); // 18:00 ya cuesta 80000
    expect(horasMaximas(franjas, indice('18:00'))).toBe(4);
  });
  it('devuelve 0 si la franja no está libre', () => {
    expect(horasMaximas(franjas, indice('10:00'))).toBe(0);
    expect(horasMaximas(franjas, 999)).toBe(0);
  });
});

describe('armarReserva', () => {
  const franjas = generarFranjas(tarifas, LUNES);
  it('calcula hora de fin y total (precio de la franja donde empieza × horas)', () => {
    const i = franjas.findIndex((x) => x.inicio === '19:00');
    expect(armarReserva(franjas, i, 2)).toEqual({
      hora_inicio: '19:00',
      hora_fin: '21:00',
      horas: 2,
      valorHora: 80000,
      total: 160000,
    });
  });
});

describe('precioDesde', () => {
  it('devuelve la tarifa más baja', () => {
    expect(precioDesde(tarifas)).toBe(60000);
    expect(precioDesde([])).toBeNull();
  });
});

import { urlWhatsApp } from '../../src/lib/whatsapp.js';
import { tipoDeCategoria, agruparPorCategoria } from '../../src/lib/productos.js';

describe('WhatsApp', () => {
  it('arma el mensaje del partido, bien codificado', () => {
    const url = urlWhatsApp({ cancha: 'Cancha 1', fecha: '2026-12-26', hora_inicio: '19:00', hora_fin: '20:00', negocio: 'Mi complejo' });
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    const texto = decodeURIComponent(url.split('text=')[1]);
    expect(texto).toContain('Cancha 1');
    expect(texto).toContain('26 de diciembre');
    expect(texto).toContain('de 19:00 a 20:00');
  });
});

describe('productos', () => {
  it('reconoce el tipo de categoría para elegir el ícono', () => {
    expect(tipoDeCategoria('Bebidas')).toBe('bebida');
    expect(tipoDeCategoria('Snacks')).toBe('snack');
    expect(tipoDeCategoria('Alquiler')).toBe('equipo');
    expect(tipoDeCategoria('Otros')).toBe('otro');
  });
  it('agrupa por categoría y ordena por nombre', () => {
    const grupos = agruparPorCategoria([
      { id: 1, nombre: 'Papas', categoria: 'Snacks' },
      { id: 2, nombre: 'Gatorade', categoria: 'Bebidas' },
      { id: 3, nombre: 'Agua', categoria: 'Bebidas' },
    ]);
    expect(grupos.map((g) => g.categoria)).toEqual(['Bebidas', 'Snacks']);
    expect(grupos[0].items.map((p) => p.nombre)).toEqual(['Agua', 'Gatorade']);
  });
  it('muestra las categorías en el orden de la tienda, con "Otros" al final', () => {
    const grupos = agruparPorCategoria([
      { id: 1, nombre: 'Pirata', categoria: 'Otros' },
      { id: 2, nombre: 'Petos', categoria: 'Alquiler' },
      { id: 3, nombre: 'Papas', categoria: 'Snacks' },
      { id: 4, nombre: 'Agua', categoria: 'Bebidas' },
    ]);
    expect(grupos.map((g) => g.categoria)).toEqual(['Bebidas', 'Snacks', 'Alquiler', 'Otros']);
  });
});
