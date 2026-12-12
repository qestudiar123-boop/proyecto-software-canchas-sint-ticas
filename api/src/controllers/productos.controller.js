const pool = require('../config/db');
const { CATEGORIAS } = require('../config/categorias');

const MENSAJE_CATEGORIA = `Elige una categoría: ${CATEGORIAS.join(', ')}`;
const MENSAJE_REPETIDO = 'Ya existe un producto con ese nombre';
// Ordena por la lista de categorías (Bebidas, Snacks, Alquiler, Otros) y luego por nombre
const ORDEN = `ORDER BY array_position(ARRAY[${CATEGORIAS.map((c) => `'${c}'`).join(', ')}]::text[], categoria::text), nombre`;

function formatear(p) {
  return { id: p.id, nombre: p.nombre, categoria: p.categoria, precio: Number(p.precio), stock: p.stock };
}

// GET /api/productos/categorias  (público)
function categorias(req, res) {
  res.json(CATEGORIAS);
}

// GET /api/productos?nombre=Agua 600 ml  (recepción, administrador)
// Con "nombre" busca ese producto exacto (sin importar mayúsculas).
async function listar(req, res, next) {
  try {
    const nombre = typeof req.query.nombre === 'string' ? req.query.nombre.trim() : '';
    const { rows } = await pool.query(
      `SELECT id, nombre, categoria, precio, stock FROM productos
       ${nombre ? 'WHERE lower(btrim(nombre)) = lower($1)' : ''} ${ORDEN}`,
      nombre ? [nombre] : []
    );
    res.json(rows.map(formatear));
  } catch (error) {
    next(error);
  }
}

// GET /api/productos/catalogo  (público: lo que el cliente puede pedir)
// No expone el stock exacto: solo si hay y, cuando quedan pocas, cuántas.
async function catalogo(req, res, next) {
  try {
    const { rows } = await pool.query(`SELECT id, nombre, categoria, precio, stock FROM productos ${ORDEN}`);
    res.json(
      rows.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        precio: Number(p.precio),
        disponible: p.stock > 0,
        quedan: p.stock > 0 && p.stock <= 5 ? p.stock : null,
      }))
    );
  } catch (error) {
    next(error);
  }
}

// POST /api/productos  (administrador)
// { "nombre": "Agua 600 ml", "categoria": "Bebidas", "precio": 3500, "stock": 40 }
async function crear(req, res, next) {
  try {
    const categoria = typeof req.body.categoria === 'string' ? req.body.categoria.trim() : '';
    const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
    const precio = Number(req.body.precio);
    const stock = req.body.stock === undefined ? 0 : Number(req.body.stock);

    if (!nombre || nombre.length > 80) {
      return res.status(400).json({ mensaje: 'El nombre es obligatorio (máximo 80 caracteres)' });
    }
    if (!CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ mensaje: MENSAJE_CATEGORIA });
    }
    if (!Number.isFinite(precio) || precio < 0) {
      return res.status(400).json({ mensaje: 'El precio debe ser un número mayor o igual a 0' });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ mensaje: 'El stock debe ser un entero mayor o igual a 0' });
    }

    const { rows } = await pool.query(
      `INSERT INTO productos (nombre, precio, stock, categoria) VALUES ($1, $2, $3, $4)
       RETURNING id, nombre, categoria, precio, stock`,
      [nombre, precio, stock, categoria]
    );
    res.status(201).json({ mensaje: 'Producto creado', producto: formatear(rows[0]) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ mensaje: MENSAJE_REPETIDO });
    next(error);
  }
}

// PUT /api/productos/:id  (administrador) — nombre, categoría y/o precio
async function actualizar(req, res, next) {
  try {
    const nombre = req.body.nombre === undefined ? null : String(req.body.nombre).trim();
    const precio = req.body.precio === undefined ? null : Number(req.body.precio);
    const categoria = req.body.categoria === undefined ? null : String(req.body.categoria).trim();

    if (nombre !== null && (!nombre || nombre.length > 80)) {
      return res.status(400).json({ mensaje: 'El nombre no puede estar vacío (máximo 80 caracteres)' });
    }
    if (categoria !== null && !CATEGORIAS.includes(categoria)) {
      return res.status(400).json({ mensaje: MENSAJE_CATEGORIA });
    }
    if (precio !== null && (!Number.isFinite(precio) || precio < 0)) {
      return res.status(400).json({ mensaje: 'El precio debe ser un número mayor o igual a 0' });
    }

    const { rows } = await pool.query(
      `UPDATE productos SET nombre = COALESCE($1, nombre), precio = COALESCE($2, precio),
                            categoria = COALESCE($4, categoria)
       WHERE id = $3 RETURNING id, nombre, categoria, precio, stock`,
      [nombre, precio, req.params.id, categoria]
    );
    if (!rows[0]) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    res.json({ mensaje: 'Producto actualizado', producto: formatear(rows[0]) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ mensaje: MENSAJE_REPETIDO });
    next(error);
  }
}

// PATCH /api/productos/:id/stock  { "cantidad": 10 }  (recepción, administrador)
// Suma (o resta, si es negativa) unidades al inventario; nunca deja el stock en negativo.
async function ajustarStock(req, res, next) {
  try {
    const cantidad = Number(req.body.cantidad);
    if (!Number.isInteger(cantidad) || cantidad === 0) {
      return res.status(400).json({ mensaje: 'La cantidad debe ser un entero distinto de 0' });
    }

    const { rows } = await pool.query(
      `UPDATE productos SET stock = stock + $1
       WHERE id = $2 AND stock + $1 >= 0 RETURNING id, nombre, categoria, precio, stock`,
      [cantidad, req.params.id]
    );
    if (rows[0]) return res.json({ mensaje: 'Stock actualizado', producto: formatear(rows[0]) });

    const existe = await pool.query('SELECT 1 FROM productos WHERE id = $1', [req.params.id]);
    if (!existe.rows[0]) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    res.status(409).json({ mensaje: 'El stock no puede quedar en negativo' });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/productos/:id  (administrador) — solo si nunca se ha vendido ni pedido
async function eliminar(req, res, next) {
  try {
    const { rowCount } = await pool.query('DELETE FROM productos WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    res.json({ mensaje: 'Producto eliminado' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        mensaje: 'El producto ya tiene ventas o pedidos y no se puede eliminar; déjalo con stock 0',
      });
    }
    next(error);
  }
}

module.exports = { categorias, listar, catalogo, crear, actualizar, ajustarStock, eliminar };
