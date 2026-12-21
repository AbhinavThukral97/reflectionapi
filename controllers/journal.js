const User = require('../db/models/User')
const Journal = require('../db/models/Journal')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateJournal } = require('../validation/journal')
const { journalStatusTypes } = require('../utils/constants/journalStatus')
const z = require('zod/v4')

const resolveSubmissionPhase = async (userId, requestedPhase) => {
    if (requestedPhase === 1 || requestedPhase === 2) {
        return requestedPhase;
    }

    const user = await User.findById(userId).select('phase');
    const userPhase = Number(user?.phase);
    return userPhase === 2 ? 2 : 1;
};

const newJournal = async (req, res) => {
    try {
        const value = await ValidateJournal(req.body);

        if (!value.success) {
            return res.status(400).send(z.prettifyError(value.error));
        }

        const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId);

        if (!fetchedReportingScale) {
            return res.status(400).send("Reporting scale ID for this journal is invalid.");
        }

        if (value.data.reportedValue < fetchedReportingScale.min || value.data.reportedValue > fetchedReportingScale.max) {
            return res.status(400).send("Reported value must be in the reporting scale range.");
        }

        const phase = await resolveSubmissionPhase(req.user._id, value.data.phase);

        const newJournalEntry = new Journal({
            userId: req.user._id,
            reportingScaleId: fetchedReportingScale._id,
            reportedValue: value.data.reportedValue,
            journalDate: value.data.journalDate,
            mediaLinks: value.data.mediaLinks || [],
            tags: value.data.tags || [],
            description: value.data.description || '',
            phase,
            lastUpdated: new Date(),
            created: new Date(),
            status: journalStatusTypes.active,
        });

        const savedJournal = await newJournalEntry.save();
        res.status(200).send(savedJournal);
    } catch (error) {
        res.status(400).send(error);
    }
}

const updateJournal = async (req, res) => {
    try {
        const value = await ValidateJournal(req.body);

        if (!value.success) {
            return res.status(400).send(z.prettifyError(value.error));
        }

        const journalId = req.params.id;
        const fetchedJournalEntry = await Journal.findById(journalId);

        if (!fetchedJournalEntry) {
            return res.status(400).send('Journal ID not found.');
        }

        if (fetchedJournalEntry.userId.toString() !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to update journal.');
        }

        const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId);

        if (!fetchedReportingScale) {
            return res.status(400).send("Reporting scale ID for this journal is invalid.");
        }

        if (value.data.reportedValue < fetchedReportingScale.min || value.data.reportedValue > fetchedReportingScale.max) {
            return res.status(400).send("Reported value must be in the reporting scale range.");
        }

        const phase = value.data.phase === 1 || value.data.phase === 2
            ? value.data.phase
            : (fetchedJournalEntry.phase === 1 || fetchedJournalEntry.phase === 2
                ? fetchedJournalEntry.phase
                : await resolveSubmissionPhase(req.user._id));

        const updatedJournal = await Journal.findByIdAndUpdate(
            journalId,
            {
                reportingScaleId: value.data.reportingScaleId,
                reportedValue: value.data.reportedValue,
                journalDate: value.data.journalDate,
                mediaLinks: value.data.mediaLinks || [],
                tags: value.data.tags || [],
                description: value.data.description || '',
                phase,
                lastUpdated: new Date(),
            },
            { new: true }
        );

        res.status(200).send(updatedJournal);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchAllJournalsByUser = async (req, res) => {
    try {
        const journals = await Journal.find({
            userId: req.user._id,
            status: journalStatusTypes.active
        }).sort({ journalDate: -1 });

        if (!journals || journals.length === 0) {
            return res.status(404).send("No journals found for the user.");
        }

        return res.status(200).send(journals);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchJournalsByMonth = async (req, res) => {
    try {
        const { year, month } = req.params;
        const yearNum = parseInt(year);
        const monthNum = parseInt(month);

        if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
            return res.status(400).send('Invalid year or month. Month must be between 1-12.');
        }

        const startDate = new Date(yearNum, monthNum - 1, 1);
        const endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);

        const journals = await Journal.find({
            userId: req.user._id,
            status: journalStatusTypes.active,
            journalDate: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ journalDate: -1 });

        return res.status(200).send(journals);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchJournalById = async (req, res) => {
    try {
        const journal = await Journal.findById(req.params.id);

        if (!journal) {
            return res.status(404).send("Journal not found.");
        }

        const { userId, ...journalInfo } = journal.toObject();
        return res.status(200).send(journalInfo);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchJournalsByScale = async (req, res) => {
    try {
        const scaleId = req.params.scaleId;

        const journals = await Journal.find({
            userId: req.user._id,
            reportingScaleId: scaleId,
            status: journalStatusTypes.active
        }).sort({ journalDate: -1 });

        if (!journals || journals.length === 0) {
            return res.status(404).send("No journals found for this reporting scale.");
        }

        return res.status(200).send(journals);
    } catch (error) {
        res.status(400).send(error);
    }
}

const softDeleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedJournalEntry = await Journal.findById(journalId);

        if (!fetchedJournalEntry) {
            return res.status(404).send('Journal not found.');
        }

        if (fetchedJournalEntry.userId.toString() !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to delete journal.');
        }

        await Journal.findByIdAndUpdate(journalId, { status: journalStatusTypes.deleted });
        res.status(200).send("Journal entry deleted.");
    } catch (error) {
        res.status(400).send(error);
    }
}

const hardDeleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedJournalEntry = await Journal.findById(journalId);

        if (!fetchedJournalEntry) {
            return res.status(404).send('Journal not found.');
        }

        if (fetchedJournalEntry.userId.toString() !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to delete journal.');
        }

        await Journal.findByIdAndDelete(journalId);
        res.status(200).send("Journal entry permanently deleted.");
    } catch (error) {
        res.status(400).send(error);
    }
}

module.exports = {
    newJournal,
    updateJournal,
    fetchAllJournalsByUser,
    fetchJournalsByMonth,
    fetchJournalById,
    fetchJournalsByScale,
    softDeleteJournal,
    hardDeleteJournal
}