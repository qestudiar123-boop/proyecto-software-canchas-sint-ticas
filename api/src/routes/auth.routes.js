const router = require('express').Router();
const { registro, login, perfil, cambiarContrasena } = require('../controllers/auth.controller');
const { verificarToken } = require('../middlewares/auth');

router.post('/registro', registro);
router.post('/login', login);
router.get('/perfil', verificarToken, perfil);
router.patch('/contrasena', verificarToken, cambiarContrasena);

module.exports = router;
