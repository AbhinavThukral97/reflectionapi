const router = require('express').Router()

const { JournalController } = require('../controllers');
const auth = require('../middleware/auth');

router.post('/new', auth, JournalController.newJournal );
router.patch('/update/:id', auth, JournalController.updateJournal );

router.get('/records', auth, JournalController.fetchAllJournalsByUser );
router.get('/month/:year/:month', auth, JournalController.fetchJournalsByMonth );
router.get('/scale/:scaleId', auth, JournalController.fetchJournalsByScale );
router.get('/:id', auth, JournalController.fetchJournalById );

router.delete('/delete/:id', auth, JournalController.softDeleteJournal );
router.delete('/hard-delete/:id', auth, JournalController.hardDeleteJournal );

module.exports = router;
