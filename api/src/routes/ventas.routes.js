const router = require('express').Router();
const c = require('../controllers/ventas.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);
router.use(verificarToken, permitirRoles('recepcionista', 'administrador'));

router.post('/', c.crear);
router.get('/', c.listar);
router.get('/:id', c.detalle);

module.exports = router;
