const pool = require('./db');
const { CATEGORIAS } = require('./categorias');

// Si una base de datos antigua tiene el mismo producto dos veces (mismo nombre, sin importar mayúsculas
// ni espacios), los junta en uno: suma el stock y conserva las ventas y pedidos que los usaban.
async function unificarProductosRepetidos() {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const { rows } = await cliente.query(
      `SELECT (array_agg(nombre ORDER BY id))[1] AS nombre, array_agg(id ORDER BY id) AS ids, SUM(stock)::int AS stock
       FROM productos GROUP BY lower(btrim(nombre)) HAVING COUNT(*) > 1`
    );
    for (const grupo of rows) {
      const [conserva, ...sobran] = grupo.ids;
      await cliente.query('UPDATE detalle_ventas SET producto_id = $1 WHERE producto_id = ANY($2::int[])', [conserva, sobran]);
      await cliente.query('UPDATE pedido_items SET producto_id = $1 WHERE producto_id = ANY($2::int[])', [conserva, sobran]);
      await cliente.query('DELETE FROM productos WHERE id = ANY($1::int[])', [sobran]);
      await cliente.query('UPDATE productos SET stock = $2, nombre = btrim(nombre) WHERE id = $1', [conserva, grupo.stock]);
      console.log(`Productos repetidos unificados: "${grupo.nombre}" (${grupo.ids.length} en 1, stock ${grupo.stock})`);
    }
    await cliente.query('COMMIT');
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

// Ajustes idempotentes al esquema: permiten actualizar una base de datos creada con una
// versión anterior de schema.sql sin perder datos. Se ejecutan al arrancar la API.
async function asegurarEsquema() {
  await pool.query('ALTER TABLE pagos ADD COLUMN IF NOT EXISTS caja_id INT REFERENCES cajas(id)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_pagos_caja ON pagos (caja_id)');
  // Un usuario solo puede tener una caja abierta a la vez
  await pool.query(
    'CREATE UNIQUE INDEX IF NOT EXISTS uq_caja_abierta_usuario ON cajas (usuario_id) WHERE fecha_cierre IS NULL'
  );

  // Bloqueo por intentos fallidos de inicio de sesión y consentimiento de datos (Ley 1581 de 2012)
  await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS intentos_fallidos INT NOT NULL DEFAULT 0');
  await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_hasta TIMESTAMP');
  await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS acepto_politicas_en TIMESTAMP');
  await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS acepto_politicas_ip VARCHAR(45)');

  // Categoría de los productos (Bebidas, Snacks, Alquiler...)
  await pool.query("ALTER TABLE productos ADD COLUMN IF NOT EXISTS categoria VARCHAR(30) NOT NULL DEFAULT 'Otros'");

  // Pedidos de productos que hacen los clientes durante su reserva
  await pool.query(`CREATE TABLE IF NOT EXISTS pedidos (
    id SERIAL PRIMARY KEY,
    reserva_id INT NOT NULL REFERENCES reservas(id),
    usuario_id INT NOT NULL REFERENCES usuarios(id),
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'entregado', 'cancelado')),
    total NUMERIC(10,2) NOT NULL CHECK (total >= 0),
    nota VARCHAR(200),
    venta_id INT REFERENCES ventas(id),
    creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
    entregado_en TIMESTAMP
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS pedido_items (
    id SERIAL PRIMARY KEY,
    pedido_id INT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES productos(id),
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0)
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_pedidos_reserva ON pedidos (reserva_id)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON pedidos (estado)');

  // Productos: sin nombres repetidos y con categoría de una lista fija
  await unificarProductosRepetidos();
  await pool.query("UPDATE productos SET categoria = 'Otros' WHERE NOT (categoria = ANY($1::text[]))", [CATEGORIAS]);
  await pool.query("ALTER TABLE productos ALTER COLUMN categoria SET DEFAULT 'Otros'");
  const categoriaValida = await pool.query("SELECT 1 FROM pg_constraint WHERE conname = 'productos_categoria_valida'");
  if (!categoriaValida.rows[0]) {
    await pool.query(
      `ALTER TABLE productos ADD CONSTRAINT productos_categoria_valida CHECK (categoria IN (${CATEGORIAS.map((c) => `'${c}'`).join(', ')}))`
    );
  }
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS uq_productos_nombre ON productos (lower(btrim(nombre)))');

  // Dos franjas de tarifa de la misma cancha y el mismo día no pueden cruzarse
  const existe = await pool.query("SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_sin_cruce'");
  if (!existe.rows[0]) {
    try {
      await pool.query(
        `ALTER TABLE tarifas ADD CONSTRAINT tarifas_sin_cruce EXCLUDE USING gist (
           cancha_id WITH =, dia_semana WITH =,
           tsrange(date '2000-01-01' + hora_inicio, date '2000-01-01' + hora_fin) WITH &&
         )`
      );
    } catch (error) {
      console.warn('Aviso: no se pudo crear la restricción tarifas_sin_cruce (¿hay franjas cruzadas?):', error.message);
    }
  }
}

module.exports = { asegurarEsquema };
