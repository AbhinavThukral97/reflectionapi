const { default: mongoose, mongo } = require("mongoose");
const { journalStatusTypes } = require("../../utils/constants/journalStatus");
const { encrypt, decrypt } = require("../../utils/encryption");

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
        index: true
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
    // Encrypt description as it contains PHI (Protected Health Information)
    description: {
        type: String
    },
    journalDate: {
        type: Date,
        required: true,
        index: true
    },
    // App phase at submission time (1 or 2). Needed so Phase 2 reports
    // without annotations can still be counted correctly.
    phase: {
        type: Number,
        enum: [1, 2],
        required: false,
        index: true,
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
    status: {
        type: String,
        required: true,
        default: journalStatusTypes.active,
        index: true
    }
});

// Index for efficient queries
journalSchema.index({ userId: 1, journalDate: -1 });
journalSchema.index({ userId: 1, status: 1 });

// Encrypt sensitive fields before saving
journalSchema.pre('save', function(next) {
    if (this.isModified('description') && this.description && !this.description.includes(':')) {
        // Only encrypt if not already encrypted
        this.description = encrypt(this.description);
    }
    next();
});

// Decrypt description after finding
const decryptDocDescription = (doc) => {
    if (doc && doc.description) {
        try {
            // Check if the description is in encrypted format (contains colons)
            // Encrypted format: iv:authTag:encryptedData
            if (doc.description.includes(':') && doc.description.split(':').length === 3) {
                doc.description = decrypt(doc.description);
            }
            // If it doesn't match encrypted format, it's plain text - leave as is
        } catch (error) {
            console.error('Failed to decrypt description:', error);
            // Keep original value if decryption fails
        }
    }
};

journalSchema.post('find', function(docs) {
    if (Array.isArray(docs)) {
        docs.forEach(decryptDocDescription);
    }
});

journalSchema.post('findOne', decryptDocDescription);
journalSchema.post('findOneAndUpdate', decryptDocDescription);

// Use init hook as fallback for all query types including findById
journalSchema.post('init', decryptDocDescription);

// Helper method to decrypt description
journalSchema.methods.getDecryptedDescription = function() {
    try {
        return this.description ? decrypt(this.description) : null;
    } catch (error) {
        console.error('Failed to decrypt description:', error);
        return null;
    }
};

module.exports = mongoose.model('Journal', journalSchema);