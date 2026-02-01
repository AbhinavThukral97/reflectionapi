const { default: mongoose } = require("mongoose");

const scaleReviewSchema = new mongoose.Schema({
    questions: [{
        question: {
            type: String,
            required: true,
        },
        response: {
            type: String,
            required: true,
        }
    }],
    reportingScaleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReportingScale',
        required: true,
    },
    userId: {
        type: String,
        required: true,
    },
    time: {
        type: Date,
        default: Date.now,
        required: true,
    }
});

module.exports = mongoose.model('ScaleReview', scaleReviewSchema);
