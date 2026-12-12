const pool = require('./db');

// Ejecuta una función dentro de una transacción: si algo falla, no se guarda nada
async function enTransaccion(funcion) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await funcion(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

module.exports = { enTransaccion };
