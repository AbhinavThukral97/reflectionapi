const router = require('express').Router();

const GDPRController = require('../controllers/gdpr');
const auth = require('../middleware/auth');

// GDPR Data Export - Right to Data Portability
router.get('/export', auth, GDPRController.exportUserData);

// GDPR Right to be Forgotten - Anonymize data
router.post('/anonymize', auth, GDPRController.anonymizeUserData);

// Consent Management
router.get('/consent', auth, GDPRController.getConsentStatus);
router.post('/consent', auth, GDPRController.updateConsent);

module.exports = router;
