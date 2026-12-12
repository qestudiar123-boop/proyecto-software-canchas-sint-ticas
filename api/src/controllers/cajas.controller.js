const pool = require('../config/db');
const { enTransaccion } = require('../config/transaccion');

const SQL_RESUMEN = `
  SELECT c.id, c.usuario_id, u.nombre AS cajero, c.fecha_apertura, c.fecha_cierre,
         c.monto_inicial, c.monto_final,
         COALESCE((SELECT SUM(valor) FROM pagos
                   WHERE caja_id = c.id AND estado = 'aprobado' AND metodo = 'efectivo'), 0) AS pagos_efectivo,
         COALESCE((SELECT SUM(valor) FROM pagos
                   WHERE caja_id = c.id AND estado = 'aprobado' AND metodo <> 'efectivo'), 0) AS pagos_otros,
         COALESCE((SELECT SUM(total) FROM ventas WHERE caja_id = c.id), 0) AS ventas_productos
  FROM cajas c JOIN usuarios u ON u.id = c.usuario_id
  WHERE c.id = $1`;

// Resumen de ingresos de una caja. Las ventas de productos se consideran en efectivo.
function armarResumen(f) {
  const inicial = Number(f.monto_inicial);
  const pagosEfectivo = Number(f.pagos_efectivo);
  const pagosOtros = Number(f.pagos_otros);
  const ventas = Number(f.ventas_productos);
  const esperado = inicial + pagosEfectivo + ventas;
  const contado = f.monto_final === null ? null : Number(f.monto_final);

  return {
    id: f.id,
    cajero: f.cajero,
    abierta: f.fecha_cierre === null,
    fecha_apertura: f.fecha_apertura,
    fecha_cierre: f.fecha_cierre,
    monto_inicial: inicial,
    pagos_reservas_efectivo: pagosEfectivo,
    pagos_reservas_otros: pagosOtros,
    ventas_productos: ventas,
    total_ingresos: pagosEfectivo + pagosOtros + ventas,
    efectivo_esperado: esperado,
    monto_contado: contado,
    diferencia: contado === null ? null : contado - esperado,
  };
}

async function resumenDe(ejecutor, cajaId) {
  const { rows } = await ejecutor.query(SQL_RESUMEN, [cajaId]);
  return rows[0] ? armarResumen(rows[0]) : null;
}

// POST /api/cajas/abrir  { "monto_inicial": 50000 }
async function abrir(req, res, next) {
  try {
    const montoInicial = req.body.monto_inicial === undefined ? 0 : Number(req.body.monto_inicial);
    if (!Number.isFinite(montoInicial) || montoInicial < 0) {
      return res.status(400).json({ mensaje: 'El monto inicial debe ser un número mayor o igual a 0' });
    }

    const { rows } = await pool.query(
      'INSERT INTO cajas (usuario_id, monto_inicial) VALUES ($1, $2) RETURNING id',
      [req.usuario.id, montoInicial]
    );
    res.status(201).json({ mensaje: 'Caja abierta', caja: await resumenDe(pool, rows[0].id) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ mensaje: 'Ya tienes una caja abierta; ciérrala antes de abrir otra' });
    }
    next(error);
  }
}

// GET /api/cajas/actual
async function actual(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL',
      [req.usuario.id]
    );
    if (!rows[0]) return res.status(404).json({ mensaje: 'No tienes una caja abierta' });
    res.json(await resumenDe(pool, rows[0].id));
  } catch (error) {
    next(error);
  }
}

// POST /api/cajas/cerrar  { "monto_contado": 181000 }   (monto_contado es opcional)
// Si no se envía, se asume que lo contado coincide con el efectivo esperado.
async function cerrar(req, res, next) {
  try {
    const enviado = req.body.monto_contado;
    if (enviado !== undefined && (!Number.isFinite(Number(enviado)) || Number(enviado) < 0)) {
      return res.status(400).json({ mensaje: 'El monto contado debe ser un número mayor o igual a 0' });
    }

    const resultado = await enTransaccion(async (cliente) => {
      const abierta = await cliente.query(
        'SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL FOR UPDATE',
        [req.usuario.id]
      );
      if (!abierta.rows[0]) return { codigo: 409, cuerpo: { mensaje: 'No tienes una caja abierta' } };

      const cajaId = abierta.rows[0].id;
      const antes = await resumenDe(cliente, cajaId);
      const contado = enviado === undefined ? antes.efectivo_esperado : Number(enviado);

      await cliente.query('UPDATE cajas SET fecha_cierre = NOW(), monto_final = $2 WHERE id = $1', [
        cajaId,
        contado,
      ]);
      return { codigo: 200, cuerpo: { mensaje: 'Caja cerrada', caja: await resumenDe(cliente, cajaId) } };
    });

    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

// GET /api/cajas   (administrador: todas; recepción: las suyas)
async function listar(req, res, next) {
  try {
    const esAdmin = req.usuario.rol === 'administrador';
    const { rows } = await pool.query(
      `SELECT c.id, u.nombre AS cajero, c.fecha_apertura, c.fecha_cierre, c.monto_inicial, c.monto_final
       FROM cajas c JOIN usuarios u ON u.id = c.usuario_id
       ${esAdmin ? '' : 'WHERE c.usuario_id = $1'}
       ORDER BY c.id DESC LIMIT 50`,
      esAdmin ? [] : [req.usuario.id]
    );
    res.json(
      rows.map((f) => ({
        id: f.id,
        cajero: f.cajero,
        abierta: f.fecha_cierre === null,
        fecha_apertura: f.fecha_apertura,
        fecha_cierre: f.fecha_cierre,
        monto_inicial: Number(f.monto_inicial),
        monto_contado: f.monto_final === null ? null : Number(f.monto_final),
      }))
    );
  } catch (error) {
    next(error);
  }
}

// GET /api/cajas/:id/resumen   (dueño de la caja o administrador)
async function resumen(req, res, next) {
  try {
    const caja = await resumenDe(pool, req.params.id);
    if (!caja) return res.status(404).json({ mensaje: 'Caja no encontrada' });

    const duenio = await pool.query('SELECT usuario_id FROM cajas WHERE id = $1', [req.params.id]);
    if (req.usuario.rol !== 'administrador' && duenio.rows[0].usuario_id !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'Esta caja no es tuya' });
    }
    res.json(caja);
  } catch (error) {
    next(error);
  }
}

module.exports = { abrir, actual, cerrar, listar, resumen };
