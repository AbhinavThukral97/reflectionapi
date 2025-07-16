const User = require('../db/models/User')
const Journal = require('../db/models/Journal')

const deleteJournal = async (req, res) => {
    try {
        const journalId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedJournalEntry = await Journal.findById(journalId);
        // Check if journal is owned by the user

        // Delete journal scale

    } catch (error) {
        res.status(400).send(error);
    }
}