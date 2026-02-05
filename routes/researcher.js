const router = require('express').Router();

const ResearcherController = require('../controllers/researcher');
const researcher = require('../middleware/researcher');

// User info endpoints (phase and onboarding preferences - read-only)
router.get('/user/:userId', researcher, ResearcherController.getUserInfo);

// Journal endpoints (limited fields: reportedValue, journalDate, created, lastUpdated only)
router.get('/user/:userId/journals', researcher, ResearcherController.getUserJournals);
router.get('/user/:userId/journals/month/:year/:month', researcher, ResearcherController.getUserJournalsByMonth);

// Scale endpoints (full access)
router.get('/user/:userId/scales', researcher, ResearcherController.getUserScales);

// Scale review endpoints (full access)
router.get('/user/:userId/scale-reviews', researcher, ResearcherController.getUserScaleReviews);
router.get('/user/:userId/scale-reviews/month/:year/:month', researcher, ResearcherController.getUserScaleReviewsByMonth);

module.exports = router;
