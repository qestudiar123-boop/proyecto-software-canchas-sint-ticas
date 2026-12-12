function noEncontrado(req, res) {
  res.status(404).json({ mensaje: 'Ruta no encontrada' });
}

// eslint-disable-next-line no-unused-vars
function manejarErrores(error, req, res, next) {
  // JSON mal formado en el cuerpo de la petición: es un error del que llama, no del servidor
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      mensaje:
        'El cuerpo de la petición no es un JSON válido. Si usas pruebas.http, revisa que las variables {{...}} tengan valor: ejecuta antes las peticiones anteriores.',
    });
  }
  console.error(error);
  res.status(500).json({ mensaje: 'Error interno del servidor' });
}

module.exports = { noEncontrado, manejarErrores };
