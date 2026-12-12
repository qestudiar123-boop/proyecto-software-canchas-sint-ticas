const router = require('express').Router();
const c = require('../controllers/productos.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);

// Público: la tienda se puede ver sin iniciar sesión
router.get('/catalogo', c.catalogo);
router.get('/categorias', c.categorias);

router.use(verificarToken);

router.get('/', permitirRoles('recepcionista', 'administrador'), c.listar);
router.post('/', permitirRoles('administrador'), c.crear);
router.put('/:id', permitirRoles('administrador'), c.actualizar);
router.patch('/:id/stock', permitirRoles('recepcionista', 'administrador'), c.ajustarStock);
router.delete('/:id', permitirRoles('administrador'), c.eliminar);

module.exports = router;
