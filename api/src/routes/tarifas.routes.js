const router = require('express').Router();
const c = require('../controllers/tarifas.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);
router.use(verificarToken, permitirRoles('administrador'));

router.put('/:id', c.actualizar);
router.delete('/:id', c.eliminar);

module.exports = router;
