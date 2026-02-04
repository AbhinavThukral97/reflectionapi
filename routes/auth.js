const router = require('express').Router()
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

const { AuthController } = require('../controllers');

router.post('/register', AuthController.registerUser );
router.post('/login', AuthController.login );
router.patch('/preferences', auth, AuthController.updatePreferences);
router.get('/preferences', auth, AuthController.getPreferences);
router.get('/phase', auth, AuthController.getPhase);
router.patch('/phase', auth, AuthController.updatePhase);
router.patch('/change-password', auth, AuthController.changePassword);

// Admin routes for phase management
router.post('/admin/phase/all', admin, AuthController.setAllUsersPhase);
router.post('/admin/phase/user', admin, AuthController.setUserPhase);

module.exports = router;