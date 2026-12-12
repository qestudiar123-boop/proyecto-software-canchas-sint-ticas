const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { validarContrasena } = require('../utils/contrasena');

// Bloqueo temporal tras varios intentos fallidos de inicio de sesión
const MAX_INTENTOS = Number(process.env.LOGIN_MAX_INTENTOS || 5);
const BLOQUEO_MINUTOS = Number(process.env.LOGIN_BLOQUEO_MINUTOS || 15);

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/registro  (siempre crea un usuario con rol "cliente")
async function registro(req, res, next) {
  try {
    const { nombre, correo, telefono, contrasena, acepta_politicas } = req.body;

    if (!nombre || !correo || !contrasena) {
      return res.status(400).json({ mensaje: 'Nombre, correo y contraseña son obligatorios' });
    }
    if (!CORREO_VALIDO.test(correo)) {
      return res.status(400).json({ mensaje: 'El correo no es válido' });
    }
    const errorClave = validarContrasena(contrasena);
    if (errorClave) return res.status(400).json({ mensaje: errorClave });
    // Ley 1581 de 2012: consentimiento expreso para el tratamiento de datos personales
    if (acepta_politicas !== true) {
      return res.status(400).json({ mensaje: 'Debes aceptar la política de tratamiento de datos personales' });
    }

    const hash = await bcrypt.hash(contrasena, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (rol_id, nombre, correo, telefono, contrasena_hash, acepto_politicas_en, acepto_politicas_ip)
       VALUES ((SELECT id FROM roles WHERE nombre = 'cliente'), $1, $2, $3, $4, NOW(), $5)
       RETURNING id, nombre, correo, telefono`,
      [nombre.trim(), correo.trim().toLowerCase(), telefono || null, hash, String(req.ip || '').slice(0, 45)]
    );

    res.status(201).json({ mensaje: 'Usuario registrado', usuario: rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ mensaje: 'Ya existe un usuario con ese correo' });
    }
    next(error);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { correo, contrasena } = req.body;
    if (!correo || !contrasena) {
      return res.status(400).json({ mensaje: 'Correo y contraseña son obligatorios' });
    }

    const { rows } = await pool.query(
      `SELECT u.id, u.nombre, u.correo, u.contrasena_hash, u.estado, r.nombre AS rol, u.intentos_fallidos,
              (u.bloqueado_hasta IS NOT NULL AND u.bloqueado_hasta > NOW()) AS bloqueado,
              CEIL(EXTRACT(EPOCH FROM (u.bloqueado_hasta - NOW())) / 60)::int AS minutos_restantes
       FROM usuarios u JOIN roles r ON r.id = u.rol_id
       WHERE u.correo = $1`,
      [correo.trim().toLowerCase()]
    );
    const usuario = rows[0];

    if (usuario && usuario.bloqueado) {
      return res.status(429).json({
        mensaje: `Cuenta bloqueada temporalmente por varios intentos fallidos. Intenta de nuevo en ${usuario.minutos_restantes} minuto(s).`,
      });
    }

    // Mismo mensaje en ambos casos para no revelar si el correo existe
    if (!usuario || !(await bcrypt.compare(contrasena, usuario.contrasena_hash))) {
      if (usuario) {
        // Cuenta un intento fallido; al llegar al máximo bloquea la cuenta y reinicia el contador
        await pool.query(
          `UPDATE usuarios SET
             intentos_fallidos = CASE WHEN intentos_fallidos + 1 >= $2 THEN 0 ELSE intentos_fallidos + 1 END,
             bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= $2
                                    THEN NOW() + ($3 * INTERVAL '1 minute') ELSE bloqueado_hasta END
           WHERE id = $1`,
          [usuario.id, MAX_INTENTOS, BLOQUEO_MINUTOS]
        );
      }
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
    }

    if (usuario.intentos_fallidos > 0) {
      await pool.query('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = $1', [usuario.id]);
    }
    if (!usuario.estado) {
      return res.status(403).json({ mensaje: 'Tu usuario está desactivado' });
    }

    const token = jwt.sign({ id: usuario.id, rol: usuario.rol }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES || '8h',
    });

    res.json({
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol },
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/auth/perfil
async function perfil(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.nombre, u.correo, u.telefono, r.nombre AS rol
       FROM usuarios u JOIN roles r ON r.id = u.rol_id
       WHERE u.id = $1`,
      [req.usuario.id]
    );
    if (!rows[0]) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
}

// PATCH /api/auth/contrasena  { "contrasena_actual": "...", "contrasena_nueva": "..." }
async function cambiarContrasena(req, res, next) {
  try {
    const { contrasena_actual, contrasena_nueva } = req.body;
    if (!contrasena_actual || !contrasena_nueva) {
      return res.status(400).json({ mensaje: 'Envía contrasena_actual y contrasena_nueva' });
    }
    const errorClave = validarContrasena(contrasena_nueva);
    if (errorClave) return res.status(400).json({ mensaje: errorClave.replace('La contraseña', 'La contraseña nueva') });
    if (contrasena_nueva === contrasena_actual) {
      return res.status(400).json({ mensaje: 'La contraseña nueva debe ser distinta de la actual' });
    }

    const { rows } = await pool.query('SELECT contrasena_hash FROM usuarios WHERE id = $1', [req.usuario.id]);
    if (!rows[0] || !(await bcrypt.compare(contrasena_actual, rows[0].contrasena_hash))) {
      return res.status(401).json({ mensaje: 'La contraseña actual no es correcta' });
    }

    await pool.query('UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2', [
      await bcrypt.hash(contrasena_nueva, 10),
      req.usuario.id,
    ]);
    res.json({ mensaje: 'Contraseña actualizada' });
  } catch (error) {
    next(error);
  }
}

module.exports = { registro, login, perfil, cambiarContrasena };
