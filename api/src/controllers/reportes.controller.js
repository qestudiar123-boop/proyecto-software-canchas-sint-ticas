const pool = require('../config/db');
const { hoyBogota, esFechaReal, diasEntre } = require('../utils/fechas');

const MAX_DIAS = 366;

// Lee ?desde=&hasta=. Sin parámetros usa el mes en curso. Responde 400 y devuelve null si algo está mal.
function leerRango(req, res) {
  const hoy = hoyBogota();
  const desde = req.query.desde || `${hoy.slice(0, 8)}01`;
  const hasta = req.query.hasta || hoy;

  if (!esFechaReal(desde) || !esFechaReal(hasta)) {
    res.status(400).json({ mensaje: 'Las fechas deben ser reales y tener formato YYYY-MM-DD' });
    return null;
  }
  if (hasta < desde) {
    res.status(400).json({ mensaje: 'La fecha "hasta" no puede ser anterior a "desde"' });
    return null;
  }
  const dias = diasEntre(desde, hasta);
  if (dias > MAX_DIAS) {
    res.status(400).json({ mensaje: `El rango no puede pasar de ${MAX_DIAS} días` });
    return null;
  }
  return { desde, hasta, dias };
}

const redondear = (n, decimales = 1) => Math.round(Number(n) * 10 ** decimales) / 10 ** decimales;

// GET /api/reportes/ocupacion?desde=&hasta=
// Horas reservadas frente a horas disponibles (las que cubren las tarifas) de cada cancha.
async function ocupacion(req, res, next) {
  try {
    const rango = leerRango(req, res);
    if (!rango) return;

    const { rows } = await pool.query(
      `WITH dias AS (
         SELECT d::date AS fecha FROM generate_series($1::date, $2::date, '1 day') AS d
       ),
       disponibles AS (
         SELECT c.id AS cancha_id, c.nombre,
                COALESCE(SUM(EXTRACT(EPOCH FROM (t.hora_fin - t.hora_inicio)) / 3600), 0) AS horas_disponibles
         FROM canchas c
         CROSS JOIN dias d
         LEFT JOIN tarifas t ON t.cancha_id = c.id AND t.dia_semana = EXTRACT(ISODOW FROM d.fecha)
         WHERE c.estado = TRUE
         GROUP BY c.id, c.nombre
       ),
       reservadas AS (
         SELECT cancha_id, COUNT(*) AS reservas,
                SUM(EXTRACT(EPOCH FROM (hora_fin - hora_inicio)) / 3600) AS horas
         FROM reservas
         WHERE fecha BETWEEN $1::date AND $2::date AND estado IN ('confirmada', 'finalizada')
         GROUP BY cancha_id
       )
       SELECT d.cancha_id, d.nombre, d.horas_disponibles,
              COALESCE(r.reservas, 0) AS reservas, COALESCE(r.horas, 0) AS horas_reservadas
       FROM disponibles d LEFT JOIN reservadas r ON r.cancha_id = d.cancha_id
       ORDER BY d.nombre`,
      [rango.desde, rango.hasta]
    );

    const canchas = rows.map((f) => {
      const disponibles = Number(f.horas_disponibles);
      const reservadas = Number(f.horas_reservadas);
      return {
        cancha_id: f.cancha_id,
        nombre: f.nombre,
        reservas: Number(f.reservas),
        horas_reservadas: redondear(reservadas),
        horas_disponibles: redondear(disponibles),
        ocupacion_pct: disponibles > 0 ? redondear((reservadas / disponibles) * 100) : 0,
      };
    });
    const totalDisp = canchas.reduce((s, c) => s + c.horas_disponibles, 0);
    const totalRes = canchas.reduce((s, c) => s + c.horas_reservadas, 0);

    res.json({
      desde: rango.desde,
      hasta: rango.hasta,
      dias: rango.dias,
      canchas,
      total: {
        reservas: canchas.reduce((s, c) => s + c.reservas, 0),
        horas_reservadas: redondear(totalRes),
        horas_disponibles: redondear(totalDisp),
        ocupacion_pct: totalDisp > 0 ? redondear((totalRes / totalDisp) * 100) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reportes/ingresos?desde=&hasta=
// Pagos de reservas aprobados (por método) más ventas de productos, con el detalle por día.
async function ingresos(req, res, next) {
  try {
    const rango = leerRango(req, res);
    if (!rango) return;
    const parametros = [rango.desde, rango.hasta];

    const [porMetodo, ventas, porDia] = await Promise.all([
      pool.query(
        `SELECT metodo, SUM(valor) AS total FROM pagos
         WHERE estado = 'aprobado' AND fecha::date BETWEEN $1::date AND $2::date
         GROUP BY metodo ORDER BY total DESC`,
        parametros
      ),
      pool.query(
        `SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS cantidad FROM ventas
         WHERE fecha::date BETWEEN $1::date AND $2::date`,
        parametros
      ),
      pool.query(
        `SELECT to_char(d, 'YYYY-MM-DD') AS fecha,
                COALESCE((SELECT SUM(valor) FROM pagos
                          WHERE estado = 'aprobado' AND fecha::date = d::date), 0) AS reservas,
                COALESCE((SELECT SUM(total) FROM ventas WHERE fecha::date = d::date), 0) AS ventas
         FROM generate_series($1::date, $2::date, '1 day') AS d
         ORDER BY d`,
        parametros
      ),
    ]);

    const metodos = porMetodo.rows.map((f) => ({ metodo: f.metodo, total: Number(f.total) }));
    const totalReservas = metodos.reduce((s, m) => s + m.total, 0);
    const totalVentas = Number(ventas.rows[0].total);

    res.json({
      desde: rango.desde,
      hasta: rango.hasta,
      totales: {
        pagos_reservas: totalReservas,
        ventas_productos: totalVentas,
        cantidad_ventas: Number(ventas.rows[0].cantidad),
        total: totalReservas + totalVentas,
      },
      por_metodo: metodos,
      por_dia: porDia.rows.map((f) => ({
        fecha: f.fecha,
        reservas: Number(f.reservas),
        ventas: Number(f.ventas),
        total: Number(f.reservas) + Number(f.ventas),
      })),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reportes/clientes-frecuentes?desde=&hasta=&limite=10
async function clientesFrecuentes(req, res, next) {
  try {
    const rango = leerRango(req, res);
    if (!rango) return;

    const limite = req.query.limite === undefined ? 10 : Number(req.query.limite);
    if (!Number.isInteger(limite) || limite < 1 || limite > 100) {
      return res.status(400).json({ mensaje: 'El límite debe ser un entero entre 1 y 100' });
    }

    const { rows } = await pool.query(
      `SELECT u.id, u.nombre, u.correo, COUNT(r.id) AS reservas,
              SUM(EXTRACT(EPOCH FROM (r.hora_fin - r.hora_inicio)) / 3600) AS horas,
              SUM(r.valor_total) AS valor_reservas,
              (SELECT COUNT(*) FROM asistencias a JOIN reservas r2 ON r2.id = a.reserva_id
               WHERE r2.usuario_id = u.id AND a.asistio = FALSE
                 AND r2.fecha BETWEEN $1::date AND $2::date) AS inasistencias
       FROM usuarios u JOIN reservas r ON r.usuario_id = u.id
       WHERE r.fecha BETWEEN $1::date AND $2::date AND r.estado IN ('confirmada', 'finalizada')
       GROUP BY u.id, u.nombre, u.correo
       ORDER BY reservas DESC, valor_reservas DESC, u.nombre
       LIMIT $3`,
      [rango.desde, rango.hasta, limite]
    );

    res.json({
      desde: rango.desde,
      hasta: rango.hasta,
      clientes: rows.map((f) => ({
        id: f.id,
        nombre: f.nombre,
        correo: f.correo,
        reservas: Number(f.reservas),
        horas: redondear(f.horas),
        valor_reservas: Number(f.valor_reservas),
        inasistencias: Number(f.inasistencias),
      })),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reportes/resumen
// Panorama del día para el tablero del administrador.
async function resumenDelDia(req, res, next) {
  try {
    const hoy = hoyBogota();
    const [reservas, asistencias, pagos, ventas, cajas, stock] = await Promise.all([
      pool.query('SELECT estado, COUNT(*) AS cantidad FROM reservas WHERE fecha = $1::date GROUP BY estado', [hoy]),
      pool.query(
        `SELECT COUNT(*) AS cantidad FROM asistencias a JOIN reservas r ON r.id = a.reserva_id
         WHERE r.fecha = $1::date AND a.asistio = TRUE`,
        [hoy]
      ),
      pool.query(
        "SELECT COALESCE(SUM(valor), 0) AS total FROM pagos WHERE estado = 'aprobado' AND fecha::date = $1::date",
        [hoy]
      ),
      pool.query('SELECT COALESCE(SUM(total), 0) AS total FROM ventas WHERE fecha::date = $1::date', [hoy]),
      pool.query('SELECT COUNT(*) AS cantidad FROM cajas WHERE fecha_cierre IS NULL'),
      pool.query('SELECT id, nombre, stock FROM productos WHERE stock <= 5 ORDER BY stock, nombre LIMIT 10'),
    ]);

    const porEstado = { pendiente: 0, confirmada: 0, finalizada: 0, cancelada: 0 };
    for (const f of reservas.rows) porEstado[f.estado] = Number(f.cantidad);

    res.json({
      fecha: hoy,
      reservas_hoy: { total: Object.values(porEstado).reduce((s, n) => s + n, 0), ...porEstado },
      asistencias_hoy: Number(asistencias.rows[0].cantidad),
      ingresos_hoy: {
        pagos_reservas: Number(pagos.rows[0].total),
        ventas_productos: Number(ventas.rows[0].total),
        total: Number(pagos.rows[0].total) + Number(ventas.rows[0].total),
      },
      cajas_abiertas: Number(cajas.rows[0].cantidad),
      stock_bajo: stock.rows,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { ocupacion, ingresos, clientesFrecuentes, resumenDelDia };
