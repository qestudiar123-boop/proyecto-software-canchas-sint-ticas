const router = require('express').Router();
const c = require('../controllers/asistencias.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

router.use(verificarToken);

router.post('/qr', permitirRoles('encargado', 'recepcionista', 'administrador'), c.registrarPorQr);
router.post('/inasistencia', permitirRoles('recepcionista', 'administrador'), c.registrarInasistencia);

module.exports = router;
