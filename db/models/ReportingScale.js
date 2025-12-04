const { default: mongoose } = require("mongoose");
const { scaleStatusTypes } = require("../../utils/constants/scaleStatus");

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

// Add indexes for better query performance
reportingScaleSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('ReportingScale', reportingScaleSchema);