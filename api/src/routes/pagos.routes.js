const router = require('express').Router();
const c = require('../controllers/pagos.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const { validarId } = require('../middlewares/params');

router.param('id', validarId);

// Público: lo llama Wompi y se valida con el checksum del evento
router.post('/webhook/wompi', c.webhookWompi);

router.use(verificarToken);

router.post('/', permitirRoles('cliente', 'recepcionista', 'administrador'), c.registrar);
router.get('/reserva/:id', c.listarPorReserva);
router.post('/:id/simular', c.simularAprobacion);

module.exports = router;
