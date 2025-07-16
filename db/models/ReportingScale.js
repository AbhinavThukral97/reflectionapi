const { default: mongoose, mongo } = require("mongoose");
const { scaleStatusTypes } = require("../../utils/constants/scaleStatus");

const scaleReviewSchema = new mongoose.Schema({
    question: {
        type: String,
        required: true,
    },
    response: {
        type: String,
        required: true,
    },
    time: {
        type: Date,
        default: Date.now,
        required: true,
    }
});

const reportingScaleSchema = new mongoose.Schema({
    min: {
        type: Number,
        required: true,
    },
    max: {
        type: Number,
        required: true,
    },
    interval: {
        type: Number,
        min: 1,
        required: true,
    },
    scaleReview: [scaleReviewSchema],
    scaleReference: {
        type: String
    },
    time: {
        type: Date,
        default: Date.now,
        required: true,
    },
    userId: {
        type: String,
        required: true,
    },
    status: {
        type: String,
        required: true,
        default: scaleStatusTypes.enabled
    }
});

module.exports = mongoose.model('ReportingScale', reportingScaleSchema);