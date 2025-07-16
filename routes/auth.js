const router = require('express').Router()

const { AuthController } = require('../controllers');

router.post('/register', AuthController.registerUser );
router.post('/login', AuthController.login );

module.exports = router;