const pool = require('../config/db');
const { enTransaccion } = require('../config/transaccion');

// POST /api/ventas
// { "items": [ { "producto_id": 1, "cantidad": 2 }, { "producto_id": 2, "cantidad": 1 } ] }
// Requiere una caja abierta. Descuenta el stock y registra la venta en esa caja.
async function crear(req, res, next) {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ mensaje: 'Envía items: una lista de 1 a 50 productos' });
    }

    // Une las líneas repetidas del mismo producto
    const cantidades = new Map();
    for (const item of items) {
      const productoId = Number(item.producto_id);
      const cantidad = Number(item.cantidad);
      if (!Number.isInteger(productoId) || productoId <= 0 || !Number.isInteger(cantidad) || cantidad <= 0) {
        return res.status(400).json({ mensaje: 'Cada item necesita producto_id y una cantidad entera mayor a 0' });
      }
      cantidades.set(productoId, (cantidades.get(productoId) || 0) + cantidad);
    }
    const ids = [...cantidades.keys()].sort((a, b) => a - b);

    const resultado = await enTransaccion(async (cliente) => {
      const caja = await cliente.query(
        'SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL',
        [req.usuario.id]
      );
      if (!caja.rows[0]) {
        return { codigo: 409, cuerpo: { mensaje: 'Abre tu caja antes de registrar ventas' } };
      }

      // Se bloquean los productos en orden de id para evitar bloqueos cruzados entre ventas
      const productos = await cliente.query(
        'SELECT id, nombre, precio, stock FROM productos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
        [ids]
      );
      if (productos.rows.length !== ids.length) {
        return { codigo: 404, cuerpo: { mensaje: 'Alguno de los productos no existe' } };
      }

      let total = 0;
      const detalle = [];
      for (const p of productos.rows) {
        const cantidad = cantidades.get(p.id);
        if (p.stock < cantidad) {
          return {
            codigo: 409,
            cuerpo: { mensaje: `Stock insuficiente de "${p.nombre}": quedan ${p.stock} y pides ${cantidad}` },
          };
        }
        const subtotal = Number(p.precio) * cantidad;
        total += subtotal;
        detalle.push({ producto_id: p.id, nombre: p.nombre, cantidad, precio_unitario: Number(p.precio), subtotal });
      }

      const venta = await cliente.query(
        'INSERT INTO ventas (caja_id, usuario_id, total) VALUES ($1, $2, $3) RETURNING id, total, fecha',
        [caja.rows[0].id, req.usuario.id, total]
      );
      for (const d of detalle) {
        await cliente.query(
          `INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario)
           VALUES ($1, $2, $3, $4)`,
          [venta.rows[0].id, d.producto_id, d.cantidad, d.precio_unitario]
        );
        await cliente.query('UPDATE productos SET stock = stock - $1 WHERE id = $2', [d.cantidad, d.producto_id]);
      }

      return {
        codigo: 201,
        cuerpo: {
          mensaje: 'Venta registrada',
          venta: { id: venta.rows[0].id, caja_id: caja.rows[0].id, total, fecha: venta.rows[0].fecha },
          items: detalle,
        },
      };
    });

    res.status(resultado.codigo).json(resultado.cuerpo);
  } catch (error) {
    next(error);
  }
}

// GET /api/ventas?caja_id=1
// Sin caja_id lista las ventas de tu caja abierta. Un administrador puede consultar cualquier caja.
async function listar(req, res, next) {
  try {
    let cajaId = req.query.caja_id;
    const esAdmin = req.usuario.rol === 'administrador';

    if (cajaId === undefined) {
      const abierta = await pool.query(
        'SELECT id FROM cajas WHERE usuario_id = $1 AND fecha_cierre IS NULL',
        [req.usuario.id]
      );
      if (!abierta.rows[0]) {
        return res.status(404).json({ mensaje: 'No tienes una caja abierta; indica ?caja_id=' });
      }
      cajaId = abierta.rows[0].id;
    } else {
      if (!/^\d+$/.test(String(cajaId))) {
        return res.status(400).json({ mensaje: 'caja_id debe ser un número' });
      }
      if (!esAdmin) {
        const duenio = await pool.query('SELECT usuario_id FROM cajas WHERE id = $1', [cajaId]);
        if (!duenio.rows[0] || duenio.rows[0].usuario_id !== req.usuario.id) {
          return res.status(403).json({ mensaje: 'Esta caja no es tuya' });
        }
      }
    }

    const { rows } = await pool.query(
      `SELECT v.id, v.total, v.fecha, u.nombre AS vendedor
       FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
       WHERE v.caja_id = $1 ORDER BY v.id DESC`,
      [cajaId]
    );
    res.json(rows.map((v) => ({ ...v, total: Number(v.total) })));
  } catch (error) {
    next(error);
  }
}

// GET /api/ventas/:id
async function detalle(req, res, next) {
  try {
    const venta = await pool.query(
      `SELECT v.id, v.caja_id, v.usuario_id, v.total, v.fecha, u.nombre AS vendedor
       FROM ventas v JOIN usuarios u ON u.id = v.usuario_id WHERE v.id = $1`,
      [req.params.id]
    );
    const v = venta.rows[0];
    if (!v) return res.status(404).json({ mensaje: 'Venta no encontrada' });
    if (req.usuario.rol !== 'administrador' && v.usuario_id !== req.usuario.id) {
      return res.status(403).json({ mensaje: 'Esta venta no es tuya' });
    }

    const items = await pool.query(
      `SELECT d.producto_id, p.nombre, d.cantidad, d.precio_unitario,
              d.cantidad * d.precio_unitario AS subtotal
       FROM detalle_ventas d JOIN productos p ON p.id = d.producto_id
       WHERE d.venta_id = $1 ORDER BY d.id`,
      [req.params.id]
    );
    res.json({
      venta: { id: v.id, caja_id: v.caja_id, vendedor: v.vendedor, total: Number(v.total), fecha: v.fecha },
      items: items.rows.map((i) => ({
        ...i,
        precio_unitario: Number(i.precio_unitario),
        subtotal: Number(i.subtotal),
      })),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, listar, detalle };
