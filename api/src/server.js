require('dotenv').config();
const app = require('./app');
const liberarReservas = require('./jobs/liberarReservas');
const { asegurarEsquema } = require('./config/esquema');

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('Faltan variables en el archivo .env (JWT_SECRET y DATABASE_URL)');
  process.exit(1);
}

async function iniciar() {
  await asegurarEsquema();
  const puerto = process.env.PORT || 3000;
  app.listen(puerto, () => {
    console.log(`API escuchando en http://localhost:${puerto}`);
    liberarReservas.iniciar();
  });
}

iniciar().catch((error) => {
  console.error('No se pudo iniciar la API:', error.message);
  process.exit(1);
});
