const { Pool, types } = require('pg');
require('dotenv').config();

// Devuelve las columnas DATE como texto 'YYYY-MM-DD' (evita desfases de zona horaria)
types.setTypeParser(1082, (valor) => valor);

// Los TIMESTAMP se guardan en hora de Colombia (UTC-5, sin horario de verano):
// se devuelven como fecha ISO con su desfase para que nadie los lea como UTC
types.setTypeParser(1114, (valor) => valor.replace(' ', 'T') + '-05:00');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  options: '-c timezone=America/Bogota',
});

module.exports = pool;
