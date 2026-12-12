const router = require('express').Router();
const c = require('../controllers/usuarios.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);
router.use(verificarToken, permitirRoles('administrador'));

router.get('/roles', c.listarRoles);
router.get('/', c.listar);
router.post('/', c.crear);
router.put('/:id', c.actualizar);
router.patch('/:id/estado', c.cambiarEstado);
router.patch('/:id/contrasena', c.restablecerContrasena);

module.exports = router;
