// Regla de contraseñas del sistema: mínimo 8 caracteres, al menos una mayúscula y un número.
function validarContrasena(contrasena) {
  if (typeof contrasena !== 'string' || contrasena.length < 8) {
    return 'La contraseña debe tener mínimo 8 caracteres';
  }
  if (!/[A-Z]/.test(contrasena)) return 'La contraseña debe incluir al menos una letra mayúscula';
  if (!/\d/.test(contrasena)) return 'La contraseña debe incluir al menos un número';
  return null;
}

module.exports = { validarContrasena };
