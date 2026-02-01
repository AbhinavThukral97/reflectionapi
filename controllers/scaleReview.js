const User = require('../db/models/User');
const ScaleReview = require('../db/models/ScaleReview');
const ReportingScale = require('../db/models/ReportingScale');
const { scaleStatusTypes } = require('../utils/constants/scaleStatus');

const createScaleReview = async (req, res) => {
    try {
        const { questions, reportingScaleId } = req.body;

        // Validate required fields
        if (!questions || !Array.isArray(questions) || questions.length === 0 || !reportingScaleId) {
            return res.status(400).send('Questions array and reportingScaleId are required.');
        }

        // Validate each question has required fields
        for (const q of questions) {
            if (!q.question || !q.response) {
                return res.status(400).send('Each question must have both question and response fields.');
            }
        }

        // Verify the reporting scale exists and belongs to the user
        const reportingScale = await ReportingScale.findById(reportingScaleId);
        if (!reportingScale) {
            return res.status(404).send('Reporting scale not found.');
        }
        if (reportingScale.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to create review for this reporting scale.');
        }

        const scaleReview = new ScaleReview({
            questions,
            reportingScaleId,
            userId: req.user._id,
            time: new Date()
        });

        const savedScaleReview = await scaleReview.save();
        res.status(200).send(savedScaleReview);
    } catch (error) {
        res.status(400).send(error);
    }
};

const getScaleReviewsByScale = async (req, res) => {
    try {
        const reportingScaleId = req.params.scaleId;

        // Verify the reporting scale exists and belongs to the user
        const reportingScale = await ReportingScale.findById(reportingScaleId);
        if (!reportingScale) {
            return res.status(404).send('Reporting scale not found.');
        }
        if (reportingScale.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to view reviews for this reporting scale.');
        }

        const scaleReviews = await ScaleReview.find({ reportingScaleId });
        res.status(200).send(scaleReviews);
    } catch (error) {
        res.status(400).send(error);
    }
};

const getScaleReviewsByUser = async (req, res) => {
    try {
        const scaleReviews = await ScaleReview.find({ userId: req.user._id }).sort({ time: -1 });
        res.status(200).send(scaleReviews);
    } catch (error) {
        res.status(400).send(error);
    }
};

const getScaleReviewById = async (req, res) => {
    try {
        const scaleReview = await ScaleReview.findById(req.params.id);
        if (!scaleReview) {
            return res.status(404).send('Scale review not found.');
        }

        // Verify ownership
        if (scaleReview.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to view this scale review.');
        }

        res.status(200).send(scaleReview);
    } catch (error) {
        res.status(400).send(error);
    }
};

const updateScaleReview = async (req, res) => {
    try {
        const { questions } = req.body;
        const scaleReview = await ScaleReview.findById(req.params.id);

        if (!scaleReview) {
            return res.status(404).send('Scale review not found.');
        }

        // Verify ownership
        if (scaleReview.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to update this scale review.');
        }

        const updateData = {};
        if (questions) {
            // Validate questions array
            if (!Array.isArray(questions) || questions.length === 0) {
                return res.status(400).send('Questions must be a non-empty array.');
            }
            // Validate each question has required fields
            for (const q of questions) {
                if (!q.question || !q.response) {
                    return res.status(400).send('Each question must have both question and response fields.');
                }
            }
            updateData.questions = questions;
        }

        const updatedScaleReview = await ScaleReview.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true }
        );

        res.status(200).send(updatedScaleReview);
    } catch (error) {
        res.status(400).send(error);
    }
};

const deleteScaleReview = async (req, res) => {
    try {
        const scaleReview = await ScaleReview.findById(req.params.id);

        if (!scaleReview) {
            return res.status(404).send('Scale review not found.');
        }

        // Verify ownership
        if (scaleReview.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to delete this scale review.');
        }

        await ScaleReview.findByIdAndDelete(req.params.id);
        res.status(200).send('Scale review deleted successfully.');
    } catch (error) {
        res.status(400).send(error);
    }
};

const getScaleReviewsByMonth = async (req, res) => {
    try {
        console.log('GET /api/scale-review/month/:year/:month - Params:', req.params);
        const { year, month } = req.params;

        // Validate year and month
        const yearNum = parseInt(year);
        const monthNum = parseInt(month);

        if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
            return res.status(400).send('Invalid year or month. Month must be between 1-12.');
        }

        // Create date range for the specified month
        const startDate = new Date(yearNum, monthNum - 1, 1); // month is 0-indexed in JS Date
        const endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999); // Last day of month

        // Find scale reviews within the date range
        const scaleReviews = await ScaleReview.find({
            userId: req.user._id,
            time: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ time: -1 }); // Sort by date descending (newest first)

        console.log('GET /api/scale-review/month/:year/:month - Response:', scaleReviews.length, 'reviews found');
        return res.status(200).send(scaleReviews);
    } catch (error) {
        console.log('GET /api/scale-review/month/:year/:month - Error:', error);
        res.status(400).send(error);
    }
};

module.exports = {
    createScaleReview,
    getScaleReviewsByScale,
    getScaleReviewsByUser,
    getScaleReviewById,
    updateScaleReview,
    deleteScaleReview,
    getScaleReviewsByMonth
};
