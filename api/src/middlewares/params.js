// Valida que el parámetro :id de la ruta sea un número entero positivo.
// Se usa con router.param('id', validarId).
function validarId(req, res, next, valor) {
  if (!/^\d+$/.test(valor)) {
    return res.status(400).json({
      mensaje: `El id "${valor}" no es válido; debe ser un número. Si usas pruebas.http, ejecuta antes la petición que lo genera.`,
    });
  }
  next();
}

module.exports = { validarId };
