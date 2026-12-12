const router = require('express').Router();
const c = require('../controllers/pedidos.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);
router.use(verificarToken);

router.post('/', permitirRoles('cliente', 'recepcionista', 'administrador'), c.crear);
router.get('/mios', c.mios);
router.get('/', permitirRoles('recepcionista', 'administrador'), c.listar);
router.patch('/:id/entregar', permitirRoles('recepcionista', 'administrador'), c.entregar);
router.patch('/:id/cancelar', permitirRoles('cliente', 'recepcionista', 'administrador'), c.cancelar);

module.exports = router;
