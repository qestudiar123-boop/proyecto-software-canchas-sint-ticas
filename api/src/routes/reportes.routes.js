const router = require('express').Router();
const c = require('../controllers/reportes.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

router.use(verificarToken, permitirRoles('administrador'));

router.get('/resumen', c.resumenDelDia);
router.get('/ocupacion', c.ocupacion);
router.get('/ingresos', c.ingresos);
router.get('/clientes-frecuentes', c.clientesFrecuentes);

module.exports = router;
