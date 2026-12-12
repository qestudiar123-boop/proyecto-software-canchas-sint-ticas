const pool = require('../config/db');
const { enTransaccion } = require('../config/transaccion');

const PERSONAL = ['recepcionista', 'administrador'];
const ESTADOS = ['pendiente', 'entregado', 'cancelado', 'todos'];

// Une las líneas repetidas y valida producto_id y cantidad
function leerItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    return { error: 'Envía items: una lista de 1 a 30 productos' };
  }
  const cantidades = new Map();
  for (const item of items) {
    const productoId = Number(item.producto_id);
    const cantidad = Number(item.cantidad);
    if (!Number.isInteger(productoId) || productoId <= 0 || !Number.isInteger(cantidad) || cantidad <= 0 || cantidad > 50) {
      return { error: 'Cada item necesita producto_id y una cantidad entera entre 1 y 50' };
    }
    cantidades.set(productoId, (cantidades.get(productoId) || 0) + cantidad);
  }
  return { cantidades, ids: [...cantidades.keys()].sort((a, b) => a - b) };
}

const SQL_PEDIDOS = `
  SELECT p.id, p.reserva_id, p.estado, p.total, p.nota, p.creado_en, p.entregado_en,
         r.fecha, to_char(r.hora_inicio, 'HH24:MI') AS hora_inicio, to_char(r.hora_fin, 'HH24:MI') AS hora_fin,
         c.nombre AS cancha, u.nombre AS cliente,
         json_agg(json_build_object('producto_id', i.producto_id, 'nombre', pr.nombre,
                                    'cantidad', i.cantidad, 'precio_unitario', i.precio_unitario)
                  ORDER BY i.id) AS items
  FROM pedidos p
  JOIN reservas r ON r.id = p.reserva_id
  JOIN canchas c ON c.id = r.cancha_id
  JOIN usuarios u ON u.id = p.usuario_id
  JOIN pedido_items i ON i.pedido_id = p.id
  JOIN productos pr ON pr.id = i.producto_id`;

function formatear(f) {
  return {
    id: f.id,
    reserva_id: f.reserva_id,
    estado: f.estado,
    total: Number(f.total),
    nota: f.nota,
    creado_en: f.creado_en,
    entregado_en: f.entregado_en,
    cancha: f.cancha,
    cliente: f.cliente,
    fecha: f.fecha,
    hora_inicio: f.hora_inicio,
    hora_fin: f.hora_fin,
    items: f.items.map((i) => ({ ...i, precio_unitario: Number(i.precio_unitario) })),
  };
}

// POST /api/pedidos
// { "reserva_id": 1, "items": [ { "producto_id": 1, "cantidad": 2 } ], "nota": "Sin hielo" }
// Se pide durante la reserva: confirmada, del día de hoy y que no haya terminado.
// El stock se aparta al pedir; se devuelve si el pedido se cancela.
async function crear(req, res, next) {
  try {
    const reservaId = Number(req.body.reserva_id);
    if (!Number.isInteger(reservaId) || reservaId <= 0) {
      return res.status(400).json({ mensaje: 'Indica la reserva (reserva_id)' });
    }
    const leidos = leerItems(req.body.items);
    if (leidos.error) return res.status(400).json({ mensaje: leidos.error });
    const nota = typeof req.body.nota === 'string' && req.body.nota.trim() ? req.body.nota.trim().slice(0, 200) : null;

    const resultado = await enTransaccion(async (cliente) => {
      const r = await cliente.query(
        `SELECT usuario_id, estado, (fecha = CURRENT_DATE) AS es_hoy, ((fecha + hora_fin) > NOW()) AS en_curso
         FROM reservas WHERE id = $1 FOR UPDATE`,
        [reservaId]
      );
      const reserva = r.rows[0];
      if (!reserva) return { codigo: 404, cuerpo: { mensaje: 'Reserva no encontrada' } };
      if (!PERSONAL.includes(req.usuario.rol) && reserva.usuario_id !== req.usuario.id) {
        return { codigo: 403, cuerpo: { mensaje: 'Esta reserva no es tuya' } };
      }
      if (reserva.estado !== 'confirmada') {
        return { codigo: 400, cuerpo: { mensaje: 'Solo puedes pedir productos para una reserva confirmada' } };
      }
      if (!reserva.es_hoy || !reserva.en_curso) {
        return {
          codigo: 400,
          cuerpo: { mensaje: 'Los pedidos se hacen el día de tu reserva, antes de que termine' },
        };
      }

      const productos = await cliente.query(
        'SELECT id, nombre, precio, stock FROM productos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
        [leidos.ids]
      );
      if (productos.rows.length !== leidos.ids.length) {
        return { codigo: 404, cuerpo: { mensaje: 'Alguno de los productos no existe' } };
      }

      let total = 0;
      const detalle = [];
      for (const p of productos.rows) {
        const cantidad = leidos.cantidades.get(p.id);
        if (p.stock < cantidad) {
          return {
            codigo: 409,
            cuerpo: {
              mensaje:
                p.stock === 0
                  ? `"${p.nombre}" está agotado`
                  : `Solo quedan ${p.stock} de "${p.nombre}" y pides ${cantidad}`,
            },
          };
        }
        const subtotal = Number(p.precio) * cantidad;
        total += subtotal;
        detalle.push({ producto_id: p.id, nombre: p.nombre, cantidad, precio_unitario: Number(p.precio), subtotal });
      }

      const pedido = await cliente.query(
        `INSERT INTO pedidos (reserva_id, usuario_id, total, nota) VALUES ($1, $2, $3, $4)
         RETURNING id, estado, creado_en`,
        [reservaId, req.usuario.id, total, nota]
      );
      for (const d of detalle) {
        await cliente.query(
          'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
          [pedido.rows[0].id, d.producto_id, d.cantidad, d.precio_unitario]
        );
        await cliente.query('UPDATE productos SET stock = stock - $1 WHERE id = $2', [d.cantidad, d.producto_id]);
      }

      return {
        codigo: 201,
        cuerpo: {
          mensaje: 'Pedido enviado. Te lo llevan a la cancha y lo pagas allá.',
          pedido: { id: pedido.rows[0].id, reserva_id: reservaId, estado: 'pendiente', total, nota },
          items: detalle,
        },
      };
    });

    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

// GET /api/pedidos/mios
async function mios(req, res, next) {
  try {
    const { rows } = await pool.query(`${SQL_PEDIDOS} WHERE p.usuario_id = $1 GROUP BY p.id, r.id, c.id, u.id ORDER BY p.id DESC LIMIT 100`, [
      req.usuario.id,
    ]);
    res.json(rows.map(formatear));
  } catch (error) {
    next(error);
  }
}

// GET /api/pedidos?estado=pendiente  (recepción, administrador)
async function listar(req, res, next) {
  try {
    const estado = req.query.estado === undefined ? 'pendiente' : req.query.estado;
    if (!ESTADOS.includes(estado)) {
      return res.status(400).json({ mensaje: `estado debe ser uno de: ${ESTADOS.join(', ')}` });
    }
    const { rows } = await pool.query(
      `${SQL_PEDIDOS} ${estado === 'todos' ? '' : 'WHERE p.estado = $1'}
       GROUP BY p.id, r.id, c.id, u.id ORDER BY r.fecha, r.hora_inicio, p.id LIMIT 200`,
      estado === 'todos' ? [] : [estado]
    );
    res.json(rows.map(formatear));
  } catch (error) {
    next(error);
  }
}

// PATCH /api/pedidos/:id/entregar  (recepción, administrador)
// Genera la venta en la caja abierta de quien entrega: el pedido se cobra en la cancha.
async function entregar(req, res, next) {
  try {
    const resultado = await enTransaccion(async (cliente) => {
      const caja = await cliente.query('SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL', [
        req.usuario.id,
      ]);
      if (!caja.rows[0]) return { codigo: 409, cuerpo: { mensaje: 'Abre tu caja antes de entregar pedidos' } };

      const p = await cliente.query('SELECT id, estado, total FROM pedidos WHERE id = $1 FOR UPDATE', [req.params.id]);
      const pedido = p.rows[0];
      if (!pedido) return { codigo: 404, cuerpo: { mensaje: 'Pedido no encontrado' } };
      if (pedido.estado !== 'pendiente') {
        return { codigo: 400, cuerpo: { mensaje: `El pedido ya está ${pedido.estado}` } };
      }

      const venta = await cliente.query(
        'INSERT INTO ventas (caja_id, usuario_id, total) VALUES ($1, $2, $3) RETURNING id',
        [caja.rows[0].id, req.usuario.id, pedido.total]
      );
      await cliente.query(
        `INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario)
         SELECT $1, producto_id, cantidad, precio_unitario FROM pedido_items WHERE pedido_id = $2`,
        [venta.rows[0].id, pedido.id]
      );
      await cliente.query(
        "UPDATE pedidos SET estado = 'entregado', venta_id = $1, entregado_en = NOW() WHERE id = $2",
        [venta.rows[0].id, pedido.id]
      );
      return {
        codigo: 200,
        cuerpo: {
          mensaje: 'Pedido entregado y cobrado en tu caja',
          pedido: { id: pedido.id, estado: 'entregado', total: Number(pedido.total), venta_id: venta.rows[0].id },
        },
      };
    });
    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

// PATCH /api/pedidos/:id/cancelar  (dueño del pedido, recepción, administrador)
async function cancelar(req, res, next) {
  try {
    const resultado = await enTransaccion(async (cliente) => {
      const p = await cliente.query('SELECT id, usuario_id, estado FROM pedidos WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      const pedido = p.rows[0];
      if (!pedido) return { codigo: 404, cuerpo: { mensaje: 'Pedido no encontrado' } };
      if (!PERSONAL.includes(req.usuario.rol) && pedido.usuario_id !== req.usuario.id) {
        return { codigo: 403, cuerpo: { mensaje: 'Este pedido no es tuyo' } };
      }
      if (pedido.estado !== 'pendiente') {
        return { codigo: 400, cuerpo: { mensaje: `No se puede cancelar: el pedido ya está ${pedido.estado}` } };
      }

      // Devuelve las unidades apartadas al inventario
      await cliente.query(
        `UPDATE productos pr SET stock = pr.stock + i.cantidad
         FROM (SELECT producto_id, SUM(cantidad) AS cantidad FROM pedido_items WHERE pedido_id = $1 GROUP BY producto_id) i
         WHERE pr.id = i.producto_id`,
        [pedido.id]
      );
      await cliente.query("UPDATE pedidos SET estado = 'cancelado' WHERE id = $1", [pedido.id]);
      return { codigo: 200, cuerpo: { mensaje: 'Pedido cancelado' } };
    });
    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, mios, listar, entregar, cancelar };
