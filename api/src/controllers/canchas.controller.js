const pool = require('../config/db');

const TIPOS = ['futbol5', 'futbol7', 'futbol8'];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/canchas  (público)
async function listar(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id, nombre, tipo, descripcion FROM canchas WHERE estado = TRUE ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

// POST /api/canchas  (administrador)
async function crear(req, res, next) {
  try {
    const { nombre, tipo, descripcion } = req.body;
    if (!nombre || !TIPOS.includes(tipo)) {
      return res.status(400).json({ mensaje: `Nombre obligatorio y tipo válido: ${TIPOS.join(', ')}` });
    }
    const { rows } = await pool.query(
      'INSERT INTO canchas (nombre, tipo, descripcion) VALUES ($1, $2, $3) RETURNING *',
      [nombre.trim(), tipo, descripcion || null]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    next(error);
  }
}

// PUT /api/canchas/:id  (administrador)
async function actualizar(req, res, next) {
  try {
    const { nombre, tipo, descripcion, estado } = req.body;
    if (tipo !== undefined && !TIPOS.includes(tipo)) {
      return res.status(400).json({ mensaje: `Tipo válido: ${TIPOS.join(', ')}` });
    }
    const { rows } = await pool.query(
      `UPDATE canchas SET
         nombre = COALESCE($1, nombre),
         tipo = COALESCE($2, tipo),
         descripcion = COALESCE($3, descripcion),
         estado = COALESCE($4, estado)
       WHERE id = $5 RETURNING *`,
      [nombre ?? null, tipo ?? null, descripcion ?? null, estado ?? null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ mensaje: 'Cancha no encontrada' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
}

// GET /api/canchas/:id/disponibilidad?fecha=YYYY-MM-DD  (público)
// Devuelve las franjas ya ocupadas ese día; lo que no aparezca está libre.
async function disponibilidad(req, res, next) {
  try {
    const { fecha } = req.query;
    if (!fecha || !FECHA.test(fecha)) {
      return res.status(400).json({ mensaje: 'Indica la fecha con formato YYYY-MM-DD' });
    }
    const { rows } = await pool.query(
      `SELECT to_char(hora_inicio, 'HH24:MI') AS hora_inicio,
              to_char(hora_fin, 'HH24:MI') AS hora_fin
       FROM reservas
       WHERE cancha_id = $1 AND fecha = $2 AND estado <> 'cancelada'
       ORDER BY hora_inicio`,
      [req.params.id, fecha]
    );
    res.json({ cancha_id: Number(req.params.id), fecha, ocupadas: rows });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, crear, actualizar, disponibilidad };
