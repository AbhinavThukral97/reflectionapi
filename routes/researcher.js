const router = require('express').Router();

const ResearcherController = require('../controllers/researcher');
const adminOrResearcher = require('../middleware/adminOrResearcher');

// Participant list endpoint
router.get('/participants', adminOrResearcher, ResearcherController.getParticipants);

// User info endpoints (phase and onboarding preferences - read-only)
router.get('/user/:userId', adminOrResearcher, ResearcherController.getUserInfo);

// Journal endpoints (limited fields: reportedValue, journalDate, created, lastUpdated only)
router.get('/user/:userId/journals', adminOrResearcher, ResearcherController.getUserJournals);
router.get('/user/:userId/journals/month/:year/:month', adminOrResearcher, ResearcherController.getUserJournalsByMonth);

// Scale endpoints (full access)
router.get('/user/:userId/scales', adminOrResearcher, ResearcherController.getUserScales);

// Scale review endpoints (full access)
router.get('/user/:userId/scale-reviews', adminOrResearcher, ResearcherController.getUserScaleReviews);
router.get('/user/:userId/scale-reviews/month/:year/:month', adminOrResearcher, ResearcherController.getUserScaleReviewsByMonth);

module.exports = router;
