const User = require('../db/models/User')
const Journal = require('../db/models/Journal')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateJournal } = require('../validation/journal')
const { journalStatusTypes } = require('../utils/constants/journalStatus')
const z = require('zod/v4')

const newJournal = async (req, res) => {
    const startTime = Date.now();
    console.log('POST /api/journal/new - Request body:', req.body);

    const value = await ValidateJournal(req.body)
    console.log('POST /api/journal/new - Validation took:', Date.now() - startTime, 'ms');

    if (!value.success) {
        console.log('POST /api/journal/new - Validation error:', z.prettifyError(value.error));
        return res.status(400).send(z.prettifyError(value.error));
    }

    // Find if reporting scale ID is valid
    const scaleStart = Date.now();
    const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId)
    console.log('POST /api/journal/new - Scale fetch took:', Date.now() - scaleStart, 'ms');

    if (!fetchedReportingScale) {
        return res.status(400).send("Reporting scale ID for this journal is invalid.")
    }

    // Find if reported value falls within the reporting scale range
    if (value.data.reportedValue >= fetchedReportingScale.min && value.data.reportedValue <= fetchedReportingScale.max) {
        const newJournalEntry = new Journal({
            userId: req.user._id,
            reportingScaleId: fetchedReportingScale._id,
            reportedValue: value.data.reportedValue,
            journalDate: value.data.journalDate,
            mediaLinks: value.data.mediaLinks || req.body.mediaLinks || [],
            tags: value.data.tags || [],
            description: value.data.description || '',
            lastUpdated: new Date(),
            created: new Date(),
            status: journalStatusTypes.active,
        });

        const saveStart = Date.now();
        const savedJournal = await newJournalEntry.save();
        console.log('POST /api/journal/new - Save took:', Date.now() - saveStart, 'ms');
        console.log('POST /api/journal/new - Total time:', Date.now() - startTime, 'ms');
        console.log('POST /api/journal/new - Response:', savedJournal);
        res.status(200).send(savedJournal);
    } else {
        console.log('POST /api/journal/new - Value out of range');
        return res.status(400).send("Reported value must be in the reporting scale range.")
    }
}

const updateJournal = async (req, res) => {
    try {
        const value = await ValidateJournal(req.body)
        if (!value.success) return res.status(400).send(z.prettifyError(value.error));
        const journalId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedJournalEntry = await Journal.findById(journalId);
        // Check if journal exists
        if (!fetchedJournalEntry) {
            return res.status(400).send('Journal ID not found.')
        }
        // Check if journal is owned by the user
        if (fetchedJournalEntry.userId.toString() !== fetchedUser._id.toString()) {
            return res.status(401).send('Unauthorized to update journal.')
        }

        // Check if the date is being changed and if another journal exists for the new date
        const newJournalDate = new Date(value.data.journalDate);
        const startOfDay = new Date(newJournalDate.getFullYear(), newJournalDate.getMonth(), newJournalDate.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(newJournalDate.getFullYear(), newJournalDate.getMonth(), newJournalDate.getDate(), 23, 59, 59, 999);

        const existingJournalForDate = await Journal.findOne({
            userId: req.user._id,
            status: journalStatusTypes.active,
            journalDate: {
                $gte: startOfDay,
                $lte: endOfDay
            },
            _id: { $ne: fetchedJournalEntry._id } // Exclude current journal from check
        });

        if (existingJournalForDate) {
            return res.status(400).send('A journal entry already exists for this date. Only one journal entry per day is allowed.')
        }

        // Find if reporting scale ID is valid
        const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId)
        if (!fetchedReportingScale) {
            return res.status(400).send("Reporting scale ID for this journal is invalid.")
        }
        // Find if reported value falls within the reporting scale range
        if (value.data.reportedValue >= fetchedReportingScale.min && value.data.reportedValue <= fetchedReportingScale.max) {
            const updatedJournal = await Journal.findByIdAndUpdate(
                journalId,
                {
                    reportingScaleId: value.data.reportingScaleId,
                    reportedValue: value.data.reportedValue,
                    journalDate: value.data.journalDate,
                    mediaLinks: value.data.mediaLinks || req.body.mediaLinks || [],
                    tags: value.data.tags || [],
                    description: value.data.description || '',
                    lastUpdated: new Date(),
                },
                { new: true }
            )
            res.status(200).send(updatedJournal);
        } else {
            return res.status(400).send("Reported value must be in the reporting scale range.")
        }
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchAllJournalsByUser = async (req,res) => {
    try {
        const journals = await Journal.find({ userId: req.user._id, status: journalStatusTypes.active });
        if(!journals || journals.length === 0) {
            return res.status(404).send("No journals found for the user.")
        }
        return res.status(200).send(journals);
    } catch(error) {
        res.status(400).send(error);
    }
}

const fetchJournalsByMonth = async (req, res) => {
    try {
        const { year, month } = req.params;

        // Validate year and month
        const yearNum = parseInt(year);
        const monthNum = parseInt(month);

        if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
            return res.status(400).send('Invalid year or month. Month must be between 1-12.');
        }

        // Create date range for the specified month
        const startDate = new Date(yearNum, monthNum - 1, 1); // month is 0-indexed in JS Date
        const endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999); // Last day of month

        // Find journals within the date range
        const journals = await Journal.find({
            userId: req.user._id,
            status: journalStatusTypes.active,
            journalDate: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ journalDate: -1 }); // Sort by date descending (newest first)

        return res.status(200).send(journals);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchJournalById = async (req,res) => {
    try {
        const journal = await Journal.findById(req.params.id);
        if(!journal) {
            return res.status(400).send("No journals found.")
        }
        const { userId, ...journalInfo } = journal._doc;
        return res.status(200).send(journalInfo);
    } catch(error) {
        res.status(400).send(error);
    }
}

const softDeleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedJournalEntry = await Journal.findById(journalId);
        // Check if journal exists
        if (!fetchedJournalEntry) {
            return res.status(400).send('Journal ID not found.')
        }
        // Check if journal is owned by the user
        if (fetchedJournalEntry.userId !== fetchedUser._id.toString()) {
            return res.status(401).send('Unauthorized to delete journal.')
        }
        // Soft delete journal
        await Journal.findByIdAndUpdate(journalId, { status: journalStatusTypes.deleted });
        res.status(200).send("Journal entry set to deleted.");
    } catch (error) {
        res.status(400).send(error);
    }
}

const hardDeleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedJournalEntry = await Journal.findById(journalId);
        // Check if journal exists
        if (!fetchedJournalEntry) {
            return res.status(400).send('Journal ID not found.')
        }
        // Check if journal is owned by the user
        if (fetchedJournalEntry.userId !== fetchedUser._id.toString()) {
            return res.status(401).send('Unauthorized to delete journal.')
        }
        // Hard delete journal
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
    softDeleteJournal,
    hardDeleteJournal
}