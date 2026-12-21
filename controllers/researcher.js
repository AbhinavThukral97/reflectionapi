const User = require('../db/models/User');
const Journal = require('../db/models/Journal');
const ReportingScale = require('../db/models/ReportingScale');
const ScaleReview = require('../db/models/ScaleReview');
const AuditLog = require('../db/models/AuditLog');
const { journalStatusTypes } = require('../utils/constants/journalStatus');
const { scaleStatusTypes } = require('../utils/constants/scaleStatus');

const JOURNAL_RESEARCHER_FIELDS =
    'reportedValue journalDate created lastUpdated reportingScaleId description tags mediaLinks phase';

const parsePhaseFromDetails = (details) => {
    const match = String(details || '').match(/phase\s+(\d)/i);
    if (!match) return null;
    const phase = Number(match[1]);
    return phase === 1 || phase === 2 ? phase : null;
};

/**
 * Build chronological phase changes for a participant from UserPhase audit logs.
 * Includes per-user updates and global "set all users" admin actions.
 */
const getUserPhaseHistory = async (userId) => {
    const logs = await AuditLog.find({
        resource: 'UserPhase',
        success: true,
        $or: [
            { userId: String(userId) },
            { dataSubjectId: String(userId) },
            { resourceId: String(userId) },
            { details: /Set all users to phase/i },
        ],
    })
        .select('timestamp details')
        .sort({ timestamp: 1 })
        .lean();

    return logs
        .map((log) => ({
            timestamp: log.timestamp,
            phase: parsePhaseFromDetails(log.details),
        }))
        .filter((entry) => entry.phase === 1 || entry.phase === 2);
};

/**
 * Resolve phase at a point in time.
 * Before the first recorded change, assume phase 1.
 */
const resolvePhaseAtTime = (phaseHistory, atTime) => {
    if (!Array.isArray(phaseHistory) || phaseHistory.length === 0) {
        return null;
    }

    const target = new Date(atTime).getTime();
    if (Number.isNaN(target)) return null;

    let phase = 1;
    for (const entry of phaseHistory) {
        const entryTime = new Date(entry.timestamp).getTime();
        if (Number.isNaN(entryTime) || entryTime > target) break;
        phase = entry.phase;
    }
    return phase;
};

/**
 * Ensure each journal has a phase value for researcher stats:
 * 1) stored journal.phase
 * 2) otherwise infer from UserPhase audit history at journal.created
 * 3) otherwise leave unset (client treats as unknown)
 */
const withResolvedJournalPhase = (journals, phaseHistory) => (
    (journals || []).map((journal) => {
        const plain = typeof journal.toObject === 'function' ? journal.toObject() : { ...journal };
        if (plain.phase === 1 || plain.phase === 2) {
            return plain;
        }

        const inferred = resolvePhaseAtTime(
            phaseHistory,
            plain.created || plain.journalDate
        );
        if (inferred === 1 || inferred === 2) {
            return { ...plain, phase: inferred };
        }
        return plain;
    })
);

// Get user's journals (score, dates, and annotation metadata: description, tags, mediaLinks)
const getUserJournals = async (req, res) => {
    try {
        const { userId } = req.params;

        // Verify the user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const [journals, phaseHistory] = await Promise.all([
            Journal.find({
                userId: userId,
                status: journalStatusTypes.active
            })
                .select(JOURNAL_RESEARCHER_FIELDS)
                .sort({ journalDate: -1 }),
            getUserPhaseHistory(userId),
        ]);

        res.status(200).send(withResolvedJournalPhase(journals, phaseHistory));
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get user's journals by month (score, dates, and annotation metadata)
const getUserJournalsByMonth = async (req, res) => {
    try {
        const { userId, year, month } = req.params;
        const yearNum = parseInt(year);
        const monthNum = parseInt(month);

        if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
            return res.status(400).send('Invalid year or month. Month must be between 1-12.');
        }

        // Verify the user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const startDate = new Date(yearNum, monthNum - 1, 1);
        const endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);

        const [journals, phaseHistory] = await Promise.all([
            Journal.find({
                userId: userId,
                status: journalStatusTypes.active,
                journalDate: {
                    $gte: startDate,
                    $lte: endDate
                }
            })
                .select(JOURNAL_RESEARCHER_FIELDS)
                .sort({ journalDate: -1 }),
            getUserPhaseHistory(userId),
        ]);

        res.status(200).send(withResolvedJournalPhase(journals, phaseHistory));
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get user's scales
const getUserScales = async (req, res) => {
    try {
        const { userId } = req.params;

        // Verify the user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const scales = await ReportingScale.find({
            userId: userId,
            status: { $in: [scaleStatusTypes.enabled, scaleStatusTypes.active] }
        }).sort({ time: -1 });

        res.status(200).send(scales);
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get user's scale reviews
const getUserScaleReviews = async (req, res) => {
    try {
        const { userId } = req.params;

        // Verify the user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const scaleReviews = await ScaleReview.find({
            userId: userId
        }).sort({ time: -1 });

        res.status(200).send(scaleReviews);
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get user's scale reviews by month
const getUserScaleReviewsByMonth = async (req, res) => {
    try {
        const { userId, year, month } = req.params;
        const yearNum = parseInt(year);
        const monthNum = parseInt(month);

        if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
            return res.status(400).send('Invalid year or month. Month must be between 1-12.');
        }

        // Verify the user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found.');
        }

        const startDate = new Date(yearNum, monthNum - 1, 1);
        const endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);

        const scaleReviews = await ScaleReview.find({
            userId: userId,
            time: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ time: -1 });

        res.status(200).send(scaleReviews);
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get user's phase and onboarding preferences (read-only)
const getUserInfo = async (req, res) => {
    try {
        const { userId } = req.params;

        // Fetch user with only the allowed fields
        const user = await User.findById(userId)
            .select('phase onboardingPreferences name email');

        if (!user) {
            return res.status(404).send('User not found.');
        }

        res.status(200).send({
            _id: user._id,
            name: user.name,
            email: user.email,
            phase: user.phase,
            onboardingPreferences: user.onboardingPreferences
        });
    } catch (error) {
        res.status(400).send(error);
    }
};

// Get list of all participant user IDs
const getParticipants = async (req, res) => {
    try {
        const { userTypes } = require('../utils/constants/user');

        // Fetch only participants with user IDs only (no PII)
        const participants = await User.find({
            userType: userTypes.participant,
            isAnonymized: false // Exclude anonymized users for GDPR compliance
        })
        .select('_id')
        .sort({ created: -1 });

        // Return just the IDs as an array
        const participantIds = participants.map(p => p._id);
        res.status(200).send(participantIds);
    } catch (error) {
        res.status(400).send(error);
    }
};

module.exports = {
    getUserJournals,
    getUserJournalsByMonth,
    getUserScales,
    getUserScaleReviews,
    getUserScaleReviewsByMonth,
    getUserInfo,
    getParticipants
};
