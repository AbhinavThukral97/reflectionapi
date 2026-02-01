const router = require('express').Router()

const { JournalController } = require('../controllers');
const auth = require('../middleware/auth');
const { uploadJournalMedia } = require('../middleware/s3Upload');

router.post('/new', auth, uploadJournalMedia, JournalController.newJournal );
router.patch('/update/:id', auth, uploadJournalMedia, JournalController.updateJournal );

router.get('/records', auth, JournalController.fetchAllJournalsByUser );
router.get('/month/:year/:month', auth, JournalController.fetchJournalsByMonth );
router.get('/scale/:scaleId', auth, JournalController.fetchJournalsByScale );
router.get('/:id', auth, JournalController.fetchJournalById );
// router.get('/page/:number', auth, JournalController.fetchJournalByPageNumber );

router.delete('/delete/:id', auth, JournalController.softDeleteJournal );
router.delete('/hard-delete/:id', auth, JournalController.hardDeleteJournal );

module.exports = router;