const router = require('express').Router();

const { ScaleReviewController } = require('../controllers');
const auth = require('../middleware/auth');

router.post('/new', auth, ScaleReviewController.createScaleReview);

router.get('/user', auth, ScaleReviewController.getScaleReviewsByUser);
router.get('/scale/:scaleId', auth, ScaleReviewController.getScaleReviewsByScale);
router.get('/month/:year/:month', auth, ScaleReviewController.getScaleReviewsByMonth);
router.get('/:id', auth, ScaleReviewController.getScaleReviewById);

router.patch('/update/:id', auth, ScaleReviewController.updateScaleReview);

router.delete('/delete/:id', auth, ScaleReviewController.deleteScaleReview);

module.exports = router;
