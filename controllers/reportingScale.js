const User = require('../db/models/User')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateScale } = require('../validation/scale')
const { scaleStatusTypes } = require('../utils/constants/scaleStatus')

const newScale = async (req, res) => {
    const value = await ValidateScale(req.body)
    if (!value.success) return res.status(400).send(z.prettifyError(value.error))

    // Check if max > min
    if (value.data.min > value.data.max) return res.status(400).send('Maximum value of the range must be greater than the minimum.')

    const reportingScale = new ReportingScale({
        min: value.data.min,
        max: value.data.max,
        interval: value.data.interval,
        scaleReference: value.data.scaleReference ? value.data.scaleReference : null,
        userId: req.user._id,
        status: scaleStatusTypes.active,
        time: new Date()
    });
    const savedReportingScale = await reportingScale.save();
    res.status(200).send(savedReportingScale);
}

const deleteScale = async (req, res) => {
    try {
        const reportingScaleId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedReportingScale = await ReportingScale.findById(reportingScaleId);
        // Check if reporting scale is owned by the user
        if (!fetchedReportingScale) {
            return res.status(400).send('Reporting scale ID not found.')
        }
        if (fetchedReportingScale.userId !== fetchedUser._id) {
            return res.status(401).send('Unauthorized to delete reporting scale.')
        }
        // Soft delete reporting scale
        const deletedScale = await ReportingScale.findOneAndUpdate({ _id: reportingScaleId }, { status: scaleStatusTypes.deleted });
        res.status(200).send("Reporting scale set to deleted.");
    } catch (error) {
        res.status(400).send(error);
    }
}

const setActiveScale = async (req, res) => {
    // Set the posted scale as the currently active scale for reporting
    try {
        const reportingScaleId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedReportingScale = await ReportingScale.findById(reportingScaleId);
        // Check if reporting scale is owned by the user
        if (!fetchedReportingScale || !fetchedReportingScale.userId) {
            return res.status(400).send('Reporting scale ID not found.')
        }
        if (fetchedReportingScale.userId !== fetchedUser._id) {
            return res.status(401).send('Unauthorized to set reporting scale to active.')
        }
        // Find current active scale
        const currentActiveScale = await ReportingScale.findOne({ userId: fetchedUser._id, status: scaleStatusTypes.active });
        const newActiveScale = await ReportingScale.findOneAndUpdate({ _id: reportingScaleId }, { status: scaleStatusTypes.active });
        const updatedLastActiveScale = await ReportingScale.findOneAndUpdate({ _id: currentActiveScale._id }, { status: scaleStatusTypes.enabled });
        res.status(200).send(newActiveScale);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchAllScalesByUser = async (req,res) => {
    try {
        const findAllScalesByUser = await ReportingScale.find({ userId: req.user._id })
        if(!findAllScalesByUser) {
            return res.status(400).send('No reporting scales found for the user.')
        }
        return res.status(200).send(findAllScalesByUser);
    } catch (error) {
        res.status(400).send(error);
    }
}

const fetchScaleById = async (req,res) => {
    try {
        const scale = await ReportingScale.findById(req.params.id);
        if(!scale) {
            return res.status(400).send('No reporting scales found for this ID.')
        }
        const { userId, ...scaleInfo } = scale;
        return res.status(200).send(scaleInfo);
    } catch (error) {
        res.status(400).send(error);
    }
}


module.exports = {
    newScale,
    deleteScale,
    setActiveScale,
    fetchAllScalesByUser,
    fetchScaleById
}