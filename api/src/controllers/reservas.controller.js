const crypto = require('crypto');
const pool = require('../config/db');

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const PERSONAL = ['recepcionista', 'administrador'];

function hoyBogota() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

// Regla de negocio 5: tres inasistencias seguidas bloquean la reserva en línea del cliente
async function clienteBloqueado(usuarioId) {
  const { rows } = await pool.query(
    `SELECT a.asistio FROM asistencias a JOIN reservas r ON r.id = a.reserva_id
     WHERE r.usuario_id = $1 ORDER BY a.fecha_registro DESC LIMIT 3`,
    [usuarioId]
  );
  return rows.length === 3 && rows.every((fila) => fila.asistio === false);
}

// POST /api/reservas
// Cliente: reserva para sí mismo. Recepcionista/administrador: puede enviar usuario_id.
async function crear(req, res, next) {
  try {
    const { cancha_id, fecha, hora_inicio, hora_fin } = req.body;

    if (!cancha_id || !FECHA.test(fecha || '') || !HORA.test(hora_inicio || '') || !HORA.test(hora_fin || '')) {
      return res.status(400).json({
        mensaje: 'Envía cancha_id, fecha (YYYY-MM-DD), hora_inicio y hora_fin (HH:MM)',
      });
    }
    if (hora_fin <= hora_inicio) {
      return res.status(400).json({ mensaje: 'La hora de fin debe ser posterior a la de inicio' });
    }
    if (fecha < hoyBogota()) {
      return res.status(400).json({ mensaje: 'No se puede reservar en una fecha pasada' });
    }

    const usuarioId =
      PERSONAL.includes(req.usuario.rol) && req.body.usuario_id ? req.body.usuario_id : req.usuario.id;

    if (req.usuario.rol === 'cliente' && (await clienteBloqueado(usuarioId))) {
      return res.status(403).json({
        mensaje: 'Tienes 3 inasistencias seguidas; habla con administración para reservar de nuevo',
      });
    }

    const cancha = await pool.query('SELECT id FROM canchas WHERE id = $1 AND estado = TRUE', [cancha_id]);
    if (!cancha.rows[0]) return res.status(404).json({ mensaje: 'La cancha no existe o está inactiva' });

    // Valor = tarifa por hora de la franja × horas reservadas
    const tarifa = await pool.query(
      `SELECT valor * (EXTRACT(EPOCH FROM ($4::time - $3::time)) / 3600) AS total
       FROM tarifas
       WHERE cancha_id = $1
         AND dia_semana = EXTRACT(ISODOW FROM $2::date)
         AND $3::time >= hora_inicio AND $3::time < hora_fin
       LIMIT 1`,
      [cancha_id, fecha, hora_inicio, hora_fin]
    );
    if (!tarifa.rows[0]) {
      return res.status(400).json({ mensaje: 'No hay tarifa definida para ese día y horario' });
    }

    const { rows } = await pool.query(
      `INSERT INTO reservas (usuario_id, cancha_id, fecha, hora_inicio, hora_fin, valor_total)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, usuario_id, cancha_id, fecha, hora_inicio, hora_fin, valor_total, estado`,
      [usuarioId, cancha_id, fecha, hora_inicio, hora_fin, tarifa.rows[0].total]
    );

    res.status(201).json({ mensaje: 'Reserva creada; queda pendiente de pago', reserva: rows[0] });
  } catch (error) {
    // 23P01 = la restricción EXCLUDE detectó un cruce de horarios
    if (error.code === '23P01') {
      return res.status(409).json({ mensaje: 'Ese horario ya está reservado en esa cancha' });
    }
    if (error.code === '23503') {
      return res.status(400).json({ mensaje: 'El usuario indicado no existe' });
    }
    next(error);
  }
}

// GET /api/reservas/mias
async function mias(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT r.id, c.nombre AS cancha, r.fecha,
              to_char(r.hora_inicio, 'HH24:MI') AS hora_inicio,
              to_char(r.hora_fin, 'HH24:MI') AS hora_fin,
              r.valor_total, r.estado, r.codigo_qr
       FROM reservas r JOIN canchas c ON c.id = r.cancha_id
       WHERE r.usuario_id = $1
       ORDER BY r.fecha DESC, r.hora_inicio DESC`,
      [req.usuario.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

// GET /api/reservas?fecha=YYYY-MM-DD&estado=&cancha_id=&buscar=&limite=   (recepción y administrador)
// Agenda general: todas las reservas, con el cliente, la cancha y lo pagado.
async function listar(req, res, next) {
  try {
    const condiciones = [];
    const parametros = [];
    const { fecha, estado, cancha_id, buscar } = req.query;

    if (fecha) {
      if (!FECHA.test(fecha)) return res.status(400).json({ mensaje: 'La fecha debe tener el formato YYYY-MM-DD' });
      parametros.push(fecha);
      condiciones.push(`r.fecha = $${parametros.length}`);
    }
    if (estado) {
      if (!['pendiente', 'confirmada', 'cancelada', 'finalizada'].includes(estado)) {
        return res.status(400).json({ mensaje: 'Estado no válido' });
      }
      parametros.push(estado);
      condiciones.push(`r.estado = $${parametros.length}`);
    }
    if (cancha_id) {
      if (!Number.isInteger(Number(cancha_id))) return res.status(400).json({ mensaje: 'cancha_id no válido' });
      parametros.push(Number(cancha_id));
      condiciones.push(`r.cancha_id = $${parametros.length}`);
    }
    if (buscar && String(buscar).trim()) {
      parametros.push(`%${String(buscar).trim()}%`);
      condiciones.push(`(u.nombre ILIKE $${parametros.length} OR u.correo ILIKE $${parametros.length} OR c.nombre ILIKE $${parametros.length})`);
    }
    const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 200, 1), 500);
    parametros.push(limite);

    const { rows } = await pool.query(
      `SELECT r.id, r.cancha_id, c.nombre AS cancha_nombre,
              r.usuario_id, u.nombre AS usuario_nombre, u.correo AS usuario_correo,
              r.fecha, to_char(r.hora_inicio, 'HH24:MI') AS hora_inicio, to_char(r.hora_fin, 'HH24:MI') AS hora_fin,
              r.valor_total, r.estado,
              COALESCE((SELECT SUM(p.valor) FROM pagos p WHERE p.reserva_id = r.id AND p.estado = 'aprobado'), 0) AS pagado
       FROM reservas r
       JOIN canchas c ON c.id = r.cancha_id
       JOIN usuarios u ON u.id = r.usuario_id
       ${condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : ''}
       ORDER BY r.fecha DESC, r.hora_inicio DESC
       LIMIT $${parametros.length}`,
      parametros
    );
    res.json(rows.map((f) => ({ ...f, valor_total: Number(f.valor_total), pagado: Number(f.pagado) })));
  } catch (error) {
    next(error);
  }
}

// PATCH /api/reservas/:id/cancelar
// El cliente solo cancela sus reservas y con más de 24 horas de anticipación.
async function cancelar(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT usuario_id, estado,
              ((fecha + hora_inicio) - NOW() >= INTERVAL '24 hours') AS con_anticipacion
       FROM reservas WHERE id = $1`,
      [req.params.id]
    );
    const reserva = rows[0];
    if (!reserva) return res.status(404).json({ mensaje: 'Reserva no encontrada' });

    const esPersonal = PERSONAL.includes(req.usuario.rol);
    if (!esPersonal && reserva.usuario_id !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'Esta reserva no es tuya' });
    }
    if (!['pendiente', 'confirmada'].includes(reserva.estado)) {
      return res.status(400).json({ mensaje: `No se puede cancelar una reserva ${reserva.estado}` });
    }
    if (!esPersonal && !reserva.con_anticipacion) {
      return res.status(400).json({
        mensaje: 'Solo puedes cancelar con más de 24 horas de anticipación; habla con recepción',
      });
    }

    await pool.query("UPDATE reservas SET estado = 'cancelada' WHERE id = $1", [req.params.id]);
    res.json({ mensaje: 'Reserva cancelada' });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/reservas/:id/confirmar  (recepcionista/administrador)
// Confirmación manual y excepcional (por ejemplo, un acuerdo con el cliente).
// Lo normal es que la reserva se confirme sola al registrarse el abono mínimo (módulo de pagos).
async function confirmar(req, res, next) {
  try {
    const { rows } = await pool.query(
      `UPDATE reservas SET estado = 'confirmada', codigo_qr = $2
       WHERE id = $1 AND estado = 'pendiente'
       RETURNING id, estado, codigo_qr`,
      [req.params.id, crypto.randomUUID()]
    );
    if (!rows[0]) {
      return res.status(404).json({ mensaje: 'No existe una reserva pendiente con ese id' });
    }
    res.json({ mensaje: 'Reserva confirmada', reserva: rows[0] });
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, mias, listar, cancelar, confirmar };
