const User = require('../db/models/User')
const Journal = require('../db/models/Journal')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateJournal } = require('../validation/journal')

const newJournal = async (req, res) => {
    const value = await ValidateJournal(req.body)
    if (!value.success) return res.status(400).send(z.prettifyError(value.error));
    // Find if reporting scale ID is valid
    const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId)
    if (!fetchedReportingScale) {
        return res.status(400).send("Reporting scale ID for this journal is invalid.")
    }
    // Find if reported value falls within the reporting scale range
    if (value.data.reportedValue >= fetchedReportingScale.min && value.data.reportedValue <= fetchedReportingScale.max) {
        const newJournalEntry = new Journal({
            userId: req.user._id,
            reportingScaleId: fetchedReportingScale._id,
            reportedValue: value.data.reportedValue,
            mediaLinks: value.data.mediaLinks,
            tags: value.data.tags,
            description: value.data.description,
            lastUpdated: new Date(),
            created: new Date(),
        });
        const savedJournal = await newJournalEntry.save();
        res.status(200).send(savedJournal);
    } else {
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
        if (fetchedJournalEntry.userId !== fetchedUser._id) {
            return res.status(401).send('Unauthorized to update journal.')
        }
        // Find if reporting scale ID is valid
        const fetchedReportingScale = await ReportingScale.findById(value.data.reportingScaleId)
        if (!fetchedReportingScale) {
            return res.status(400).send("Reporting scale ID for this journal is invalid.")
        }
        // Find if reported value falls within the reporting scale range
        if (value.data.reportedValue >= fetchedReportingScale.min && value.data.reportedValue <= fetchedReportingScale.max) {
            const updatedJournal = await Journal.findByIdAndDelete(
                journalId,
                {
                    reportingScaleId: value.data.reportingScaleId,
                    reportedValue: value.data.reportedValue,
                    mediaLinks: value.data.mediaLinks,
                    tags: value.data.tags,
                    description: value.data.description,
                    lastUpdated: new Date(),
                }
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
        const journals = Journal.find({ userId: req.user._id });
        if(!journals) {
            return res.status(400).send("No journals found for the user.")
        }
        return res.status(200).send(journals);
    } catch(error) {
        res.status(400).send(error);
    }
}

const fetchJournalById = async (req,res) => {
    try {
        const journal = Journal.findById(req.params.id);
        if(!journal) {
            return res.status(400).send("No journals found.")
        }
        const { userId, ...journalInfo } = journal;
        return res.status(200).send(journalInfo);
    } catch(error) {
        res.status(400).send(error);
    }
}

const deleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedJournalEntry = await Journal.findById(journalId);
        // Check if journal exists
        if (!fetchedJournalEntry) {
            return res.status(400).send('Journal ID not found.')
        }
        // Check if journal is owned by the user
        if (fetchedJournalEntry.userId !== fetchedUser._id) {
            return res.status(401).send('Unauthorized to delete journal.')
        }
        // Delete journal scale
        const deletedJournal = await Journal.findByIdAndDelete(journalId);
        res.status(200).send(deletedJournal);
    } catch (error) {
        res.status(400).send(error);
    }
}

module.exports = {
    newJournal,
    updateJournal,
    fetchAllJournalsByUser,
    fetchJournalById,
    deleteJournal
}