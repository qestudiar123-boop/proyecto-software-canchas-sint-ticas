const router = require('express').Router();
const c = require('../controllers/cajas.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);
router.use(verificarToken, permitirRoles('recepcionista', 'administrador'));

router.post('/abrir', c.abrir);
router.get('/actual', c.actual);
router.post('/cerrar', c.cerrar);
router.get('/', c.listar);
router.get('/:id/resumen', c.resumen);

module.exports = router;
