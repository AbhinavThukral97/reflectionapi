const { default: mongoose } = require("mongoose");

// HIPAA requires audit logs for all access to PHI (Protected Health Information)
const auditLogSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true
    },
    action: {
        type: String,
        required: true,
        enum: [
            'CREATE',
            'READ',
            'UPDATE',
            'DELETE',
            'LOGIN',
            'LOGOUT',
            'LOGIN_FAILED',
            'DATA_EXPORT',
            'DATA_ANONYMIZE',
            'CONSENT_GIVEN',
            'CONSENT_WITHDRAWN'
        ]
    },
    resource: {
        type: String,
        required: true, // e.g., 'Journal', 'User', 'ReportingScale'
    },
    resourceId: {
        type: String, // ID of the resource being accessed
    },
    userAgent: {
        type: String,
    },
    timestamp: {
        type: Date,
        default: Date.now,
        required: true,
        index: true
    },
    success: {
        type: Boolean,
        required: true,
        default: true
    },
    details: {
        type: String, // Additional context about the action
    },
    // For GDPR compliance - track data subject
    dataSubjectId: {
        type: String, // The user whose data was accessed (may differ from userId)
    }
});

// Index for efficient querying
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ dataSubjectId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });

// Audit logs should never be modified or deleted (HIPAA requirement)
auditLogSchema.pre('remove', function(next) {
    next(new Error('Audit logs cannot be deleted'));
});

auditLogSchema.pre('findOneAndDelete', function(next) {
    next(new Error('Audit logs cannot be deleted'));
});

auditLogSchema.pre('findOneAndUpdate', function(next) {
    next(new Error('Audit logs cannot be modified'));
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
