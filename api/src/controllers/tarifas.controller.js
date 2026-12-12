const pool = require('../config/db');

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const VALOR_MAX = 99999999;

function formatear(t) {
  return {
    id: t.id,
    cancha_id: t.cancha_id,
    dia_semana: t.dia_semana,
    hora_inicio: String(t.hora_inicio).slice(0, 5),
    hora_fin: String(t.hora_fin).slice(0, 5),
    valor: Number(t.valor),
  };
}

const diaValido = (d) => Number.isInteger(d) && d >= 1 && d <= 7;
const valorValido = (v) => Number.isFinite(v) && v >= 0 && v <= VALOR_MAX;

// GET /api/canchas/:id/tarifas  (público: el cliente ve cuánto cuesta cada franja)
async function listarPorCancha(req, res, next) {
  try {
    const cancha = await pool.query('SELECT id FROM canchas WHERE id = $1', [req.params.id]);
    if (!cancha.rows[0]) return res.status(404).json({ mensaje: 'Cancha no encontrada' });

    const { rows } = await pool.query(
      'SELECT * FROM tarifas WHERE cancha_id = $1 ORDER BY dia_semana, hora_inicio',
      [req.params.id]
    );
    res.json(rows.map(formatear));
  } catch (error) {
    next(error);
  }
}

// POST /api/canchas/:id/tarifas  (administrador)
// { "dias": [1,2,3,4,5], "hora_inicio": "06:00", "hora_fin": "18:00", "valor": 60000 }
// También acepta "dia_semana": 6 para un solo día. 1 = lunes ... 7 = domingo.
// Si alguna franja se cruza con otra, no se guarda ninguna.
async function crear(req, res, next) {
  try {
    const { hora_inicio, hora_fin } = req.body;
    const valor = Number(req.body.valor);
    const dias = Array.isArray(req.body.dias) ? req.body.dias.map(Number) : [Number(req.body.dia_semana)];

    if (dias.length === 0 || !dias.every(diaValido)) {
      return res.status(400).json({ mensaje: 'Indica dias (o dia_semana) con números del 1 (lunes) al 7 (domingo)' });
    }
    if (new Set(dias).size !== dias.length) {
      return res.status(400).json({ mensaje: 'Hay días repetidos en la lista' });
    }
    if (!HORA.test(hora_inicio || '') || !HORA.test(hora_fin || '')) {
      return res.status(400).json({ mensaje: 'hora_inicio y hora_fin deben tener formato HH:MM' });
    }
    if (hora_fin <= hora_inicio) {
      return res.status(400).json({ mensaje: 'La hora de fin debe ser posterior a la de inicio' });
    }
    if (!valorValido(valor)) {
      return res.status(400).json({ mensaje: 'El valor por hora debe ser un número entre 0 y 99999999' });
    }

    const { rows } = await pool.query(
      `INSERT INTO tarifas (cancha_id, dia_semana, hora_inicio, hora_fin, valor)
       SELECT $1, d::smallint, $3::time, $4::time, $5 FROM unnest($2::int[]) AS d
       RETURNING *`,
      [req.params.id, dias, hora_inicio, hora_fin, valor]
    );
    const tarifas = rows.map(formatear).sort((a, b) => a.dia_semana - b.dia_semana);
    res.status(201).json({ mensaje: `${tarifas.length} tarifa(s) creada(s)`, tarifas });
  } catch (error) {
    if (error.code === '23P01') {
      return res.status(409).json({
        mensaje: 'La franja se cruza con otra tarifa de esa cancha en alguno de los días; no se guardó ninguna',
      });
    }
    if (error.code === '23503') return res.status(404).json({ mensaje: 'La cancha no existe' });
    next(error);
  }
}

// PUT /api/tarifas/:id  (administrador) — dia_semana, hora_inicio, hora_fin y/o valor
// No cambia el valor de las reservas ya creadas: cada una conserva el precio con el que se hizo.
async function actualizar(req, res, next) {
  try {
    const { dia_semana, hora_inicio, hora_fin, valor } = req.body;

    if (dia_semana !== undefined && !diaValido(Number(dia_semana))) {
      return res.status(400).json({ mensaje: 'dia_semana debe ser un número del 1 (lunes) al 7 (domingo)' });
    }
    for (const [campo, hora] of [['hora_inicio', hora_inicio], ['hora_fin', hora_fin]]) {
      if (hora !== undefined && !HORA.test(hora)) {
        return res.status(400).json({ mensaje: `${campo} debe tener formato HH:MM` });
      }
    }
    if (valor !== undefined && !valorValido(Number(valor))) {
      return res.status(400).json({ mensaje: 'El valor por hora debe ser un número entre 0 y 99999999' });
    }

    const { rows } = await pool.query(
      `UPDATE tarifas SET
         dia_semana = COALESCE($1::smallint, dia_semana),
         hora_inicio = COALESCE($2::time, hora_inicio),
         hora_fin = COALESCE($3::time, hora_fin),
         valor = COALESCE($4::numeric, valor)
       WHERE id = $5 RETURNING *`,
      [
        dia_semana === undefined ? null : Number(dia_semana),
        hora_inicio ?? null,
        hora_fin ?? null,
        valor === undefined ? null : Number(valor),
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ mensaje: 'Tarifa no encontrada' });
    res.json({ mensaje: 'Tarifa actualizada', tarifa: formatear(rows[0]) });
  } catch (error) {
    if (error.code === '23P01') {
      return res.status(409).json({ mensaje: 'La franja se cruza con otra tarifa de esa cancha ese día' });
    }
    if (error.code === '23514') {
      return res.status(400).json({ mensaje: 'La hora de fin debe ser posterior a la de inicio' });
    }
    next(error);
  }
}

// DELETE /api/tarifas/:id  (administrador)
async function eliminar(req, res, next) {
  try {
    const { rowCount } = await pool.query('DELETE FROM tarifas WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ mensaje: 'Tarifa no encontrada' });
    res.json({ mensaje: 'Tarifa eliminada' });
  } catch (error) {
    next(error);
  }
}

module.exports = { listarPorCancha, crear, actualizar, eliminar };
