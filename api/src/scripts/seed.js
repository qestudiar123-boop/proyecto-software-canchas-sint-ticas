// Datos de demostración: usuarios del personal, dos canchas con sus tarifas y productos de la tienda.
// Se puede ejecutar varias veces: no duplica nada. Cambia las contraseñas antes de desplegar.
// Uso: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { asegurarEsquema } = require('../config/esquema');

// Productos de la tienda: [nombre, categoría, precio, stock]
const PRODUCTOS = [
  ['Agua 600 ml', 'Bebidas', 3500, 40],
  ['Gatorade', 'Bebidas', 5000, 25],
  ['Gaseosa 400 ml', 'Bebidas', 3500, 30],
  ['Jugo Hit', 'Bebidas', 3000, 24],
  ['Papas de paquete', 'Snacks', 2500, 24],
  ['Maní salado', 'Snacks', 2000, 24],
  ['Barra de cereal', 'Snacks', 2500, 20],
  ['Juego de petos', 'Alquiler', 4000, 6],
  ['Balón de fútbol', 'Alquiler', 5000, 4],
];

async function main() {
  await asegurarEsquema(); // por si la base de datos viene de una versión anterior

  const hash = await bcrypt.hash('Admin12345', 10);
  await pool.query(
    `INSERT INTO usuarios (rol_id, nombre, correo, contrasena_hash)
     VALUES ((SELECT id FROM roles WHERE nombre = 'administrador'), 'Administrador', 'admin@canchas.local', $1)
     ON CONFLICT (correo) DO NOTHING`,
    [hash]
  );

  // Personal de demostración: recepcionista y encargado de cancha
  const hashPersonal = await bcrypt.hash('Clave12345', 10);
  for (const [rol, nombre, correo] of [
    ['recepcionista', 'Rosa Recepción', 'recepcion@canchas.local'],
    ['encargado', 'Enrique Encargado', 'encargado@canchas.local'],
  ]) {
    await pool.query(
      `INSERT INTO usuarios (rol_id, nombre, correo, contrasena_hash)
       VALUES ((SELECT id FROM roles WHERE nombre = $1), $2, $3, $4)
       ON CONFLICT (correo) DO NOTHING`,
      [rol, nombre, correo, hashPersonal]
    );
  }

  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM canchas');
  if (rows[0].total === 0) {
    const canchas = await pool.query(
      `INSERT INTO canchas (nombre, tipo, descripcion) VALUES
         ('Cancha 1', 'futbol5', 'Sintética techada'),
         ('Cancha 2', 'futbol7', 'Sintética al aire libre')
       RETURNING id`
    );
    // Valores de ejemplo por hora: diurna 06:00-18:00 y nocturna 18:00-23:00, todos los días
    for (const { id } of canchas.rows) {
      for (let dia = 1; dia <= 7; dia++) {
        await pool.query(
          `INSERT INTO tarifas (cancha_id, dia_semana, hora_inicio, hora_fin, valor) VALUES
             ($1, $2, '06:00', '18:00', 60000),
             ($1, $2, '18:00', '23:00', 80000)`,
          [id, dia]
        );
      }
    }
  }

  // Tienda: crea los productos que falten y clasifica los que quedaron sin categoría (en "Otros")
  for (const [nombre, categoria, precio, stock] of PRODUCTOS) {
    await pool.query(
      `INSERT INTO productos (nombre, categoria, precio, stock)
       SELECT $1::varchar, $2::varchar, $3::numeric, $4::int
       WHERE NOT EXISTS (SELECT 1 FROM productos WHERE lower(btrim(nombre)) = lower($1::varchar))`,
      [nombre, categoria, precio, stock]
    );
    await pool.query("UPDATE productos SET categoria = $2::varchar WHERE lower(nombre) = lower($1::varchar) AND categoria = 'Otros'", [nombre, categoria]);
  }

  console.log('Datos de demostración listos:');
  console.log('  administrador  admin@canchas.local      / Admin12345');
  console.log('  recepcionista  recepcion@canchas.local  / Clave12345');
  console.log('  encargado      encargado@canchas.local  / Clave12345');
  console.log(`  tienda         ${PRODUCTOS.length} productos de demostración`);
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
