const router = require('express').Router()

const { JournalController } = require('../controllers');
const auth = require('../middleware/auth');

// router.post('/new', auth, JournalController.newJournal );
// router.post('/update/:id', auth, JournalController.updateJournal );

// router.get('/:id', auth, JournalController.fetchJournalById );
// router.get('/records', auth, JournalController.fetchAllJournalsByUser );
// router.get('/page/:number', auth, JournalController.fetchJournalByPageNumber );

// router.delete('/delete/:id', auth, JournalController.deleteJournal );

module.exports = router;