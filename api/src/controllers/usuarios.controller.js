const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { validarContrasena } = require('../utils/contrasena');

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SQL_USUARIO = `
  SELECT u.id, u.nombre, u.correo, u.telefono, r.nombre AS rol, u.estado, u.creado_en
  FROM usuarios u JOIN roles r ON r.id = u.rol_id`;

async function obtener(id) {
  const { rows } = await pool.query(`${SQL_USUARIO} WHERE u.id = $1`, [id]);
  return rows[0];
}

// GET /api/usuarios/roles
async function listarRoles(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT id, nombre FROM roles ORDER BY id');
    res.json(rows);
  } catch (error) {
    next(error);
  }
}

// GET /api/usuarios?rol=cliente&estado=true&buscar=ana&pagina=1&limite=50
async function listar(req, res, next) {
  try {
    const { rol, estado, buscar } = req.query;
    const limite = req.query.limite === undefined ? 50 : Number(req.query.limite);
    const pagina = req.query.pagina === undefined ? 1 : Number(req.query.pagina);

    if (!Number.isInteger(limite) || limite < 1 || limite > 200 || !Number.isInteger(pagina) || pagina < 1) {
      return res.status(400).json({ mensaje: 'limite debe estar entre 1 y 200 y pagina ser un entero desde 1' });
    }
    if (estado !== undefined && !['true', 'false'].includes(estado)) {
      return res.status(400).json({ mensaje: 'estado debe ser true o false' });
    }

    const condiciones = [];
    const parametros = [];
    if (rol) {
      parametros.push(rol);
      condiciones.push(`r.nombre = $${parametros.length}`);
    }
    if (estado !== undefined) {
      parametros.push(estado === 'true');
      condiciones.push(`u.estado = $${parametros.length}`);
    }
    if (buscar) {
      parametros.push(`%${buscar}%`);
      condiciones.push(`(u.nombre ILIKE $${parametros.length} OR u.correo ILIKE $${parametros.length})`);
    }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const total = await pool.query(
      `SELECT COUNT(*) AS total FROM usuarios u JOIN roles r ON r.id = u.rol_id ${donde}`,
      parametros
    );
    const { rows } = await pool.query(
      `${SQL_USUARIO} ${donde} ORDER BY u.id LIMIT $${parametros.length + 1} OFFSET $${parametros.length + 2}`,
      [...parametros, limite, (pagina - 1) * limite]
    );
    res.json({ total: Number(total.rows[0].total), pagina, limite, usuarios: rows });
  } catch (error) {
    next(error);
  }
}

// POST /api/usuarios  (crea personal u otros usuarios con cualquier rol)
async function crear(req, res, next) {
  try {
    const { nombre, correo, telefono, contrasena, rol } = req.body;

    if (!nombre || !correo || !contrasena || !rol) {
      return res.status(400).json({ mensaje: 'Nombre, correo, contraseña y rol son obligatorios' });
    }
    if (!CORREO_VALIDO.test(correo)) return res.status(400).json({ mensaje: 'El correo no es válido' });
    const errorClave = validarContrasena(contrasena);
    if (errorClave) return res.status(400).json({ mensaje: errorClave });

    const rolFila = await pool.query('SELECT id FROM roles WHERE nombre = $1', [rol]);
    if (!rolFila.rows[0]) return res.status(400).json({ mensaje: 'El rol no existe; consulta /api/usuarios/roles' });

    const hash = await bcrypt.hash(contrasena, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (rol_id, nombre, correo, telefono, contrasena_hash)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [rolFila.rows[0].id, nombre.trim(), correo.trim().toLowerCase(), telefono || null, hash]
    );
    res.status(201).json({ mensaje: 'Usuario creado', usuario: await obtener(rows[0].id) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ mensaje: 'Ya existe un usuario con ese correo' });
    next(error);
  }
}

// PUT /api/usuarios/:id  — nombre, telefono y/o rol
async function actualizar(req, res, next) {
  try {
    const { nombre, telefono, rol } = req.body;
    const propio = Number(req.params.id) === req.usuario.id;

    if (nombre !== undefined && !String(nombre).trim()) {
      return res.status(400).json({ mensaje: 'El nombre no puede estar vacío' });
    }
    if (propio && rol !== undefined && rol !== 'administrador') {
      return res.status(400).json({ mensaje: 'No puedes quitarte a ti mismo el rol de administrador' });
    }

    let rolId = null;
    if (rol !== undefined) {
      const rolFila = await pool.query('SELECT id FROM roles WHERE nombre = $1', [rol]);
      if (!rolFila.rows[0]) return res.status(400).json({ mensaje: 'El rol no existe; consulta /api/usuarios/roles' });
      rolId = rolFila.rows[0].id;
    }

    const { rowCount } = await pool.query(
      `UPDATE usuarios SET
         nombre = COALESCE($1, nombre),
         telefono = COALESCE($2, telefono),
         rol_id = COALESCE($3, rol_id)
       WHERE id = $4`,
      [nombre === undefined ? null : String(nombre).trim(), telefono ?? null, rolId, req.params.id]
    );
    if (!rowCount) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({ mensaje: 'Usuario actualizado', usuario: await obtener(req.params.id) });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/usuarios/:id/estado  { "estado": false }  — desactiva o reactiva la cuenta
async function cambiarEstado(req, res, next) {
  try {
    const { estado } = req.body;
    if (typeof estado !== 'boolean') {
      return res.status(400).json({ mensaje: 'estado debe ser true o false' });
    }
    if (Number(req.params.id) === req.usuario.id && estado === false) {
      return res.status(400).json({ mensaje: 'No puedes desactivar tu propia cuenta' });
    }

    const { rowCount } = await pool.query('UPDATE usuarios SET estado = $1 WHERE id = $2', [estado, req.params.id]);
    if (!rowCount) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({
      mensaje: estado ? 'Usuario reactivado' : 'Usuario desactivado; pierde el acceso de inmediato',
      usuario: await obtener(req.params.id),
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/usuarios/:id/contrasena  { "contrasena": "nueva-clave" }  — restablecimiento por el administrador
async function restablecerContrasena(req, res, next) {
  try {
    const { contrasena } = req.body;
    const errorClave = validarContrasena(contrasena);
    if (errorClave) return res.status(400).json({ mensaje: errorClave });
    const hash = await bcrypt.hash(contrasena, 10);
    const { rowCount } = await pool.query('UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2', [
      hash,
      req.params.id,
    ]);
    if (!rowCount) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({ mensaje: 'Contraseña restablecida' });
  } catch (error) {
    next(error);
  }
}

module.exports = { listarRoles, listar, crear, actualizar, cambiarEstado, restablecerContrasena };
