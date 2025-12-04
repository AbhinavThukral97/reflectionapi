const router = require('express').Router()
const auth = require('../middleware/auth');

const { AuthController } = require('../controllers');

router.post('/register', AuthController.registerUser );
router.post('/login', AuthController.login );
router.patch('/preferences', auth, AuthController.updatePreferences);

module.exports = router;