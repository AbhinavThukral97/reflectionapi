const { default: mongoose, mongo } = require("mongoose");

const mediaSchema = new mongoose.Schema({
    mediaLink: {
        type: String,
        required: true
    },
    mediaType: {
        type: String,
        required: true
    }
});

const journalSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
    },
    reportingScaleId: {
        type: String,
        required: true,
    },
    reportedValue: {
        type: Number,
        required: true,
    },
    mediaLinks: {
        type: [mediaSchema]
    },
    tags: {
        type: [String]
    },
    description: {
        type: String
    },
    lastUpdated: {
        type: Date,
        required: true,
    },
    created: {
        type: Date,
        default: Date.now,
        required: true,
    },
});

module.exports = mongoose.model('Journal', journalSchema);