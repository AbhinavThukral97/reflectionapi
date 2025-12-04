const User = require('../db/models/User')
const ReportingScale = require('../db/models/ReportingScale')
const { ValidateScale } = require('../validation/scale')
const { scaleStatusTypes } = require('../utils/constants/scaleStatus')
const z = require('zod/v4')

const newScale = async (req, res) => {
    console.log('POST /api/scale/new - Request body:', req.body);
    const value = await ValidateScale(req.body)
    if (!value.success) return res.status(400).send(z.prettifyError(value.error))

    // Check if max > min
    if (value.data.min > value.data.max) return res.status(400).send('Maximum value of the range must be greater than the minimum.')

    // Check if a scale with the same min, max, and interval already exists for this user
    const existingScale = await ReportingScale.findOne({
        userId: req.user._id,
        min: value.data.min,
        max: value.data.max,
        interval: value.data.interval,
        status: { $in: [scaleStatusTypes.enabled, scaleStatusTypes.active] }
    });

    if (existingScale) {
        // If the existing scale is not already active, set it as active
        if (existingScale.status !== scaleStatusTypes.active) {
            // Find current active scale and set it to enabled
            const currentActiveScale = await ReportingScale.findOne({
                userId: req.user._id,
                status: scaleStatusTypes.active
            });
            if (currentActiveScale) {
                await ReportingScale.findOneAndUpdate(
                    { _id: currentActiveScale._id },
                    { status: scaleStatusTypes.enabled }
                );
            }
            // Set existing scale as active
            const updatedScale = await ReportingScale.findOneAndUpdate(
                { _id: existingScale._id },
                { status: scaleStatusTypes.active },
                { new: true }
            );
            console.log('POST /api/scale/new - Response:', updatedScale);
            return res.status(200).send(updatedScale);
        }
        // If already active, just return it
        console.log('POST /api/scale/new - Response:', existingScale);
        return res.status(200).send(existingScale);
    }

    // Create new scale if no existing scale found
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
    console.log('POST /api/scale/new - Response:', savedReportingScale);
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
        console.log('POST /api/scale/active/:id - Request params:', req.params);
        const reportingScaleId = req.params.id;

        // Fetch both scales in parallel
        const [fetchedReportingScale, currentActiveScale] = await Promise.all([
            ReportingScale.findById(reportingScaleId),
            ReportingScale.findOne({ userId: req.user._id, status: scaleStatusTypes.active })
        ]);

        // Check if reporting scale is owned by the user
        if (!fetchedReportingScale || !fetchedReportingScale.userId) {
            return res.status(400).send('Reporting scale ID not found.')
        }
        if (fetchedReportingScale.userId !== req.user._id.toString()) {
            return res.status(401).send('Unauthorized to set reporting scale to active.')
        }

        // Update both scales in parallel
        const updates = [
            ReportingScale.findOneAndUpdate(
                { _id: reportingScaleId },
                { status: scaleStatusTypes.active },
                { new: true }
            )
        ];

        if (currentActiveScale) {
            updates.push(
                ReportingScale.findOneAndUpdate(
                    { _id: currentActiveScale._id },
                    { status: scaleStatusTypes.enabled }
                )
            );
        }

        const [newActiveScale] = await Promise.all(updates);

        console.log('POST /api/scale/active/:id - Response:', newActiveScale);
        res.status(200).send(newActiveScale);
    } catch (error) {
        console.log('POST /api/scale/active/:id - Error:', error);
        res.status(400).send(error);
    }
}

const fetchAllScalesByUser = async (req,res) => {
    try {
        console.log('GET /api/scale/records - User ID:', req.user._id);
        const startTime = Date.now();
        const findAllScalesByUser = await ReportingScale.find({ userId: req.user._id.toString(), status: { $in: [scaleStatusTypes.enabled, scaleStatusTypes.active] } })
        const endTime = Date.now();
        console.log('GET /api/scale/records - Query took:', endTime - startTime, 'ms');
        if(!findAllScalesByUser) {
            return res.status(400).send('No reporting scales found for the user.')
        }
        console.log('GET /api/scale/records - Response:', findAllScalesByUser.length, 'scales found');
        return res.status(200).send(findAllScalesByUser);
    } catch (error) {
        console.log('GET /api/scale/records - Error:', error);
        res.status(400).send(error);
    }
}

const fetchScaleById = async (req,res) => {
    try {
        const scale = await ReportingScale.findById(req.params.id);
        if(!scale) {
            return res.status(400).send('No reporting scales found for this ID.')
        }
        const { userId, ...scaleInfo } = scale._doc;
        return res.status(200).send(scaleInfo);
    } catch (error) {
        res.status(400).send(error);
    }
}

const getActiveScale = async (req, res) => {
    try {
        console.log('GET /api/scale/active - User ID:', req.user._id);
        const activeScale = await ReportingScale.findOne({ userId: req.user._id, status: scaleStatusTypes.active });
        if (!activeScale) {
            console.log('GET /api/scale/active - No active scale found');
            return res.status(404).send('No active reporting scale found for the user.');
        }
        console.log('GET /api/scale/active - Response:', activeScale);
        return res.status(200).send(activeScale);
    } catch (error) {
        console.log('GET /api/scale/active - Error:', error);
        res.status(400).send(error);
    }
}

const hardDeleteScale = async (req, res) => {
    try {
        const reportingScaleId = req.params.id;
        const fetchedUser = await User.findById(req.user._id);
        const fetchedReportingScale = await ReportingScale.findById(reportingScaleId);
        // Check if reporting scale is owned by the user
        if (!fetchedReportingScale) {
            return res.status(400).send('Reporting scale ID not found.')
        }
        if (fetchedReportingScale.userId !== fetchedUser._id.toString()) {
            return res.status(401).send('Unauthorized to delete reporting scale.')
        }
        // Hard delete reporting scale
        await ReportingScale.findByIdAndDelete(reportingScaleId);
        res.status(200).send("Reporting scale permanently deleted.");
    } catch (error) {
        res.status(400).send(error);
    }
}


module.exports = {
    newScale,
    deleteScale,
    setActiveScale,
    fetchAllScalesByUser,
    fetchScaleById,
    getActiveScale,
    hardDeleteScale
}