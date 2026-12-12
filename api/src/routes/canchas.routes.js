const router = require('express').Router();
const c = require('../controllers/canchas.controller');
const tarifas = require('../controllers/tarifas.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);

router.get('/', c.listar);
router.get('/:id/disponibilidad', c.disponibilidad);
router.get('/:id/tarifas', tarifas.listarPorCancha);
router.post('/', verificarToken, permitirRoles('administrador'), c.crear);
router.put('/:id', verificarToken, permitirRoles('administrador'), c.actualizar);
router.post('/:id/tarifas', verificarToken, permitirRoles('administrador'), tarifas.crear);

module.exports = router;
