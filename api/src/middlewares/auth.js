const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Verifica el token JWT y consulta el usuario en la base de datos, de modo que:
//  - un usuario desactivado o eliminado pierde el acceso de inmediato, aunque su token no haya vencido;
//  - un cambio de rol se aplica en la siguiente petición.
async function verificarToken(req, res, next) {
  const encabezado = req.headers.authorization || '';
  const [tipo, token] = encabezado.split(' ');

  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ mensaje: 'Falta el token de autenticación' });
  }

  let datos;
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ mensaje: 'Token inválido o vencido' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT u.estado, r.nombre AS rol FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE u.id = $1',
      [datos.id]
    );
    if (!rows[0] || !rows[0].estado) {
      return res.status(401).json({ mensaje: 'Tu usuario no existe o está desactivado' });
    }
    req.usuario = { id: datos.id, rol: rows[0].rol };
    next();
  } catch (error) {
    next(error);
  }
}

// Permite el paso solo a los roles indicados
function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return res.status(403).json({ mensaje: 'No tienes permiso para esta acción' });
    }
    next();
  };
}

module.exports = { verificarToken, permitirRoles };
