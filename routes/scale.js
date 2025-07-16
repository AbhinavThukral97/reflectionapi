const router = require('express').Router()

const { ReportingScaleController } = require('../controllers');
const auth = require('../middleware/auth');

router.post('/new', auth, ReportingScaleController.newScale);
// router.post('/update/:id', auth, ReportingScaleController.updateReportingScale );
router.post('/active/:id', auth, ReportingScaleController.setActiveScale)

// router.get('/:id', auth, ReportingScaleController.fetchScaleById );
// router.get('/records', auth, ReportingScaleController.fetchAllScalesByUser );

router.delete('/delete/:id', auth, ReportingScaleController.deleteScale );

module.exports = router;