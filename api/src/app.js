const express = require('express');
const cors = require('cors');
const { noEncontrado, manejarErrores } = require('./middlewares/errores');

const app = express();

// Orígenes permitidos (CORS_ORIGENES, separados por coma). Sin definir, se permite cualquiera (solo desarrollo).
const origenes = (process.env.CORS_ORIGENES || '').split(',').map((o) => o.trim()).filter(Boolean);
if (!origenes.length && process.env.NODE_ENV === 'production') {
  console.warn('AVISO: define CORS_ORIGENES en el .env para limitar quién puede usar la API');
}
app.use(
  cors(
    origenes.length
      ? { origin: (origen, cb) => cb(null, !origen || origenes.includes(origen)) }
      : undefined
  )
);
app.use(express.json());

app.get('/api/salud', (req, res) => res.json({ estado: 'ok' }));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/canchas', require('./routes/canchas.routes'));
app.use('/api/reservas', require('./routes/reservas.routes'));
app.use('/api/pagos', require('./routes/pagos.routes'));
app.use('/api/asistencias', require('./routes/asistencias.routes'));
app.use('/api/productos', require('./routes/productos.routes'));
app.use('/api/cajas', require('./routes/cajas.routes'));
app.use('/api/ventas', require('./routes/ventas.routes'));
app.use('/api/reportes', require('./routes/reportes.routes'));
app.use('/api/tarifas', require('./routes/tarifas.routes'));
app.use('/api/usuarios', require('./routes/usuarios.routes'));
app.use('/api/pedidos', require('./routes/pedidos.routes'));

app.use(noEncontrado);
app.use(manejarErrores);

module.exports = app;
