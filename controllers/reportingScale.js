const User = require('../db/models/User')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateScale } = require('../validation/scale')
const { scaleStatusTypes } = require('../utils/constants/scaleStatus')

const newScale = async (req, res) => {
    const value = await ValidateScale(req.body)
    if (!value.success) return res.status(400).send(z.prettifyError(value.error))
    
    // Check if max > min
    if(value.data.min > value.data.max) return res.status(400).send('Maximum value of the range must be greater than the minimum.')

    const reportingScale = new ReportingScale({
        min: value.data.min,
        max: value.data.max,
        interval: value.data.interval,
        scaleReference: value.data.scaleReference ?  value.data.scaleReference : null,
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

        // Delete reporting scale

        // Remove reporting scale as a reference from the user's list of scales

    } catch (error) {
        res.status(400).send(error);
    }
}

const setActiveScale = async (req, res) => {
    // Set the posted scale as the currently active scale for reporting
}



module.exports = {
    newScale,
    deleteScale,
    setActiveScale
}