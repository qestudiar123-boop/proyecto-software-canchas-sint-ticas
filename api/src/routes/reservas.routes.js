const router = require('express').Router();
const c = require('../controllers/reservas.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);

router.use(verificarToken);

router.post('/', permitirRoles('cliente', 'recepcionista', 'administrador'), c.crear);
router.get('/', permitirRoles('recepcionista', 'administrador'), c.listar);
router.get('/mias', c.mias);
router.patch('/:id/cancelar', permitirRoles('cliente', 'recepcionista', 'administrador'), c.cancelar);
router.patch('/:id/confirmar', permitirRoles('recepcionista', 'administrador'), c.confirmar);

module.exports = router;
