const pool = require('../config/db');

function hoyBogota() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

// POST /api/asistencias/qr   { "codigo_qr": "..." }
// El encargado escanea el QR de la reserva y queda registrada la asistencia.
async function registrarPorQr(req, res, next) {
  try {
    const { codigo_qr } = req.body;
    if (!codigo_qr) return res.status(400).json({ mensaje: 'Envía el codigo_qr' });

    const { rows } = await pool.query(
      `SELECT r.id, r.estado, r.fecha,
              to_char(r.hora_inicio, 'HH24:MI') AS hora_inicio,
              to_char(r.hora_fin, 'HH24:MI') AS hora_fin,
              c.nombre AS cancha, u.nombre AS cliente
       FROM reservas r
       JOIN canchas c ON c.id = r.cancha_id
       JOIN usuarios u ON u.id = r.usuario_id
       WHERE r.codigo_qr = $1`,
      [codigo_qr]
    );
    const reserva = rows[0];
    if (!reserva) return res.status(404).json({ mensaje: 'Código QR no válido' });
    if (reserva.estado !== 'confirmada') {
      return res.status(400).json({ mensaje: `La reserva está ${reserva.estado}` });
    }
    if (reserva.fecha !== hoyBogota()) {
      return res.status(400).json({ mensaje: `La reserva es para el ${reserva.fecha}, no para hoy` });
    }

    await pool.query('INSERT INTO asistencias (reserva_id, encargado_id, asistio) VALUES ($1, $2, TRUE)', [
      reserva.id,
      req.usuario.id,
    ]);
    res.status(201).json({
      mensaje: 'Asistencia registrada',
      reserva: {
        id: reserva.id,
        cancha: reserva.cancha,
        cliente: reserva.cliente,
        hora_inicio: reserva.hora_inicio,
        hora_fin: reserva.hora_fin,
      },
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ mensaje: 'La asistencia de esta reserva ya fue registrada' });
    }
    next(error);
  }
}

// POST /api/asistencias/inasistencia   { "reserva_id": 1 }  (recepción/administrador)
// Registra que el cliente no llegó. Solo después de terminada la reserva.
async function registrarInasistencia(req, res, next) {
  try {
    const { reserva_id } = req.body;
    if (!reserva_id) return res.status(400).json({ mensaje: 'Envía el reserva_id' });

    const { rows } = await pool.query(
      `SELECT estado, ((fecha + hora_fin) < NOW()) AS terminada FROM reservas WHERE id = $1`,
      [reserva_id]
    );
    const reserva = rows[0];
    if (!reserva) return res.status(404).json({ mensaje: 'Reserva no encontrada' });
    if (reserva.estado !== 'confirmada') {
      return res.status(400).json({ mensaje: `La reserva está ${reserva.estado}` });
    }
    if (!reserva.terminada) {
      return res.status(400).json({ mensaje: 'La reserva aún no ha terminado' });
    }

    await pool.query('INSERT INTO asistencias (reserva_id, encargado_id, asistio) VALUES ($1, $2, FALSE)', [
      reserva_id,
      req.usuario.id,
    ]);
    res.status(201).json({ mensaje: 'Inasistencia registrada' });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ mensaje: 'Esta reserva ya tiene la asistencia registrada' });
    }
    next(error);
  }
}

module.exports = { registrarPorQr, registrarInasistencia };
