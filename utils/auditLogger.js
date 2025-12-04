const AuditLog = require('../db/models/AuditLog');

/**
 * Logs an action for HIPAA compliance
 * @param {Object} params - Audit log parameters
 * @param {string} params.userId - User performing the action
 * @param {string} params.action - Action type (CREATE, READ, UPDATE, DELETE, etc.)
 * @param {string} params.resource - Resource type (Journal, User, etc.)
 * @param {string} params.resourceId - ID of the resource
 * @param {Object} params.req - Express request object
 * @param {boolean} params.success - Whether the action was successful
 * @param {string} params.details - Additional details
 * @param {string} params.dataSubjectId - ID of user whose data was accessed
 */
const logAudit = async (params) => {
    try {
        const {
            userId,
            action,
            resource,
            resourceId = null,
            req,
            success = true,
            details = null,
            dataSubjectId = null
        } = params;

        const auditLog = new AuditLog({
            userId,
            action,
            resource,
            resourceId,
            userAgent: req.headers['user-agent'] || 'unknown',
            timestamp: new Date(),
            success,
            details,
            dataSubjectId: dataSubjectId || userId
        });

        await auditLog.save();
    } catch (error) {
        // Don't fail the request if audit logging fails, but log the error
        console.error('Audit logging failed:', error);
    }
};

/**
 * Middleware to automatically log API access
 */
const auditMiddleware = (action, resource) => {
    return async (req, res, next) => {
        // Store original methods
        const originalSend = res.send;
        const originalJson = res.json;

        let success = true;
        let responseData = null;

        // Override send method
        res.send = function(data) {
            success = res.statusCode < 400;
            responseData = data;
            originalSend.call(this, data);
        };

        // Override json method
        res.json = function(data) {
            success = res.statusCode < 400;
            responseData = data;
            originalJson.call(this, data);
        };

        // Log after response is sent
        res.on('finish', async () => {
            if (req.user && req.user._id) {
                await logAudit({
                    userId: req.user._id,
                    action,
                    resource,
                    resourceId: req.params.id || null,
                    req,
                    success,
                    details: success ? null : `Status: ${res.statusCode}`,
                    dataSubjectId: req.user._id
                });
            }
        });

        next();
    };
};

module.exports = {
    logAudit,
    auditMiddleware
};
