const { default: mongoose, mongo } = require("mongoose");
const { accessTypes } = require("../../utils/constants/access");
const { userTypes } = require("../../utils/constants/user");
const { encrypt, decrypt } = require("../../utils/encryption");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        min: 6,
    },
    email: {
        type: String,
        required: true,
        min: 6,
        max: 255,
        unique: true,
    },
    // Store encrypted phone number for PII protection
    phone: {
        type: String,
        required: true,
        min: 10,
    },
    // Hash of phone for duplicate checking (since phone is encrypted)
    phoneHash: {
        type: String,
        unique: true,
        sparse: true
    },
    password: {
        type: String,
        required: true,
        min: 1024,
    },
    userType: {
        type: String,
        required: true,
        min: 5,
        default: userTypes.participant
    },
    access: {
        type: String,
        default: accessTypes.unverified
    },
    created: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: String,
        min: 24
    },
    // GDPR Compliance fields
    gdprConsent: {
        type: Boolean,
        default: false,
        required: true
    },
    gdprConsentDate: {
        type: Date
    },
    dataProcessingConsent: {
        type: Boolean,
        default: false,
        required: true
    },
    marketingConsent: {
        type: Boolean,
        default: false
    },
    // Track if user is anonymized (GDPR right to be forgotten)
    isAnonymized: {
        type: Boolean,
        default: false
    },
    anonymizedDate: {
        type: Date
    },
    // HIPAA Compliance - track last access for audit
    lastLogin: {
        type: Date
    },
    lastPasswordChange: {
        type: Date
    },
    // Data retention
    dataRetentionDate: {
        type: Date // Date when data should be reviewed for deletion
    },
    // Onboarding preferences
    onboardingPreferences: {
        journalFrequency: {
            type: String,
            enum: ['daily', 'twice-daily', 'weekly', 'custom']
        },
        // Custom frequency configuration (used when journalFrequency is 'custom')
        customFrequency: {
            daysOfWeek: [{
                type: Number,
                min: 0,  // 0 = Sunday
                max: 6   // 6 = Saturday
            }],
            timesPerDay: {
                type: Number,
                min: 1,
                default: 1
            }
        },
        reminderTime: {
            hour: {
                type: Number,
                min: 0,
                max: 23
            },
            minute: {
                type: Number,
                min: 0,
                max: 59
            }
        },
        onboardingCompleted: {
            type: Boolean,
            default: false
        },
        onboardingCompletedDate: {
            type: Date
        }
    },
    // App phase tracking (phase 1 or phase 2)
    phase: {
        type: Number,
        enum: [1, 2],
        default: 1,
        required: true
    }
});

// Encrypt phone before saving
userSchema.pre('save', function(next) {
    if (this.isModified('phone') && !this.phone.includes(':')) {
        // Only encrypt if not already encrypted (check for presence of ':' delimiter)
        const crypto = require('crypto');
        this.phoneHash = crypto.createHash('sha256').update(this.phone).digest('hex');
        this.phone = encrypt(this.phone);
    }
    next();
});

// Decrypt phone after finding
userSchema.methods.getDecryptedPhone = function() {
    try {
        return decrypt(this.phone);
    } catch (error) {
        console.error('Failed to decrypt phone:', error);
        return null;
    }
};

// Remove sensitive data when converting to JSON
userSchema.methods.toJSON = function() {
    const obj = this.toObject();
    delete obj.password;
    delete obj.phoneHash;
    // Decrypt phone for response
    if (obj.phone) {
        try {
            obj.phone = decrypt(obj.phone);
        } catch (error) {
            obj.phone = null;
        }
    }
    return obj;
};

module.exports = mongoose.model('User', userSchema);