const User = require('../db/models/User');
const Journal = require('../db/models/Journal');
const ReportingScale = require('../db/models/ReportingScale');
const { anonymize } = require('../utils/encryption');
const { logAudit } = require('../utils/auditLogger');

/**
 * GDPR Data Export - Right to Data Portability
 * Export all user data in a machine-readable format
 */
const exportUserData = async (req, res) => {
    try {
        const userId = req.user._id;

        // Fetch all user data
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const journals = await Journal.find({ userId, status: { $ne: 'DELETED' } });
        const scales = await ReportingScale.find({ userId, status: { $ne: 'DELETED' } });

        // Prepare data export
        const dataExport = {
            exportDate: new Date().toISOString(),
            userData: {
                name: user.name,
                email: user.email,
                phone: user.getDecryptedPhone(),
                userType: user.userType,
                created: user.created,
                gdprConsent: user.gdprConsent,
                gdprConsentDate: user.gdprConsentDate,
                dataProcessingConsent: user.dataProcessingConsent,
                marketingConsent: user.marketingConsent
            },
            journals: journals.map(journal => ({
                id: journal._id,
                reportedValue: journal.reportedValue,
                description: journal.description,
                tags: journal.tags,
                journalDate: journal.journalDate,
                created: journal.created,
                lastUpdated: journal.lastUpdated
            })),
            reportingScales: scales.map(scale => ({
                id: scale._id,
                min: scale.min,
                max: scale.max,
                interval: scale.interval,
                scaleReference: scale.scaleReference,
                created: scale.time
            }))
        };

        // Log audit trail
        await logAudit({
            userId,
            action: 'DATA_EXPORT',
            resource: 'User',
            resourceId: userId,
            req,
            success: true,
            details: 'User requested data export (GDPR compliance)'
        });

        res.status(200).json(dataExport);
    } catch (error) {
        console.error('Data export error:', error);
        res.status(500).send('Failed to export data.');
    }
};

/**
 * GDPR Right to be Forgotten - Anonymize User Data
 * This anonymizes rather than deletes to maintain referential integrity
 * and comply with legal retention requirements
 */
const anonymizeUserData = async (req, res) => {
    try {
        const userId = req.user._id;

        // Fetch user
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        if (user.isAnonymized) {
            return res.status(400).send('User data is already anonymized.');
        }

        // Anonymize user data
        user.name = anonymize(user.name);
        user.email = anonymize(user.email);
        user.phone = anonymize('phone');
        user.phoneHash = anonymize('phoneHash');
        user.isAnonymized = true;
        user.anonymizedDate = new Date();

        await user.save();

        // Anonymize journal descriptions
        const journals = await Journal.find({ userId });
        for (const journal of journals) {
            journal.description = anonymize('journal_description');
            journal.tags = [];
            await journal.save();
        }

        // Log audit trail
        await logAudit({
            userId,
            action: 'DATA_ANONYMIZE',
            resource: 'User',
            resourceId: userId,
            req,
            success: true,
            details: 'User data anonymized per GDPR right to be forgotten'
        });

        res.status(200).send('Your data has been anonymized successfully. Your account will be deactivated.');
    } catch (error) {
        console.error('Anonymization error:', error);
        res.status(500).send('Failed to anonymize data.');
    }
};

/**
 * Update user consent preferences (GDPR requirement)
 */
const updateConsent = async (req, res) => {
    try {
        const userId = req.user._id;
        const { gdprConsent, dataProcessingConsent, marketingConsent } = req.body;

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        // Update consent fields
        if (typeof gdprConsent === 'boolean') {
            user.gdprConsent = gdprConsent;
            if (gdprConsent) {
                user.gdprConsentDate = new Date();
            }
        }

        if (typeof dataProcessingConsent === 'boolean') {
            user.dataProcessingConsent = dataProcessingConsent;
        }

        if (typeof marketingConsent === 'boolean') {
            user.marketingConsent = marketingConsent;
        }

        await user.save();

        // Log audit trail
        await logAudit({
            userId,
            action: gdprConsent ? 'CONSENT_GIVEN' : 'CONSENT_WITHDRAWN',
            resource: 'User',
            resourceId: userId,
            req,
            success: true,
            details: `Consent updated: GDPR=${gdprConsent}, Processing=${dataProcessingConsent}, Marketing=${marketingConsent}`
        });

        res.status(200).json({
            message: 'Consent preferences updated successfully.',
            consent: {
                gdprConsent: user.gdprConsent,
                dataProcessingConsent: user.dataProcessingConsent,
                marketingConsent: user.marketingConsent,
                gdprConsentDate: user.gdprConsentDate
            }
        });
    } catch (error) {
        console.error('Consent update error:', error);
        res.status(500).send('Failed to update consent preferences.');
    }
};

/**
 * Get user consent status
 */
const getConsentStatus = async (req, res) => {
    try {
        const userId = req.user._id;

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        res.status(200).json({
            gdprConsent: user.gdprConsent,
            gdprConsentDate: user.gdprConsentDate,
            dataProcessingConsent: user.dataProcessingConsent,
            marketingConsent: user.marketingConsent,
            isAnonymized: user.isAnonymized
        });
    } catch (error) {
        console.error('Get consent error:', error);
        res.status(500).send('Failed to retrieve consent status.');
    }
};

module.exports = {
    exportUserData,
    anonymizeUserData,
    updateConsent,
    getConsentStatus
};
