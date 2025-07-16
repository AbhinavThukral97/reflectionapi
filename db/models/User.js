const { default: mongoose, mongo } = require("mongoose");
const { accessTypes } = require("../../utils/constants/access");
const { userTypes } = require("../../utils/constants/user");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        min: 6,
    },
    email: {
        type: String,
        required: true,
        min: 6,
        max: 255,
        unique: true,
    },
    phone: {
        type: String,
        required: true,
        min: 10,
        max: 12,
        unique: true,
    },
    password: {
        type: String,
        required: true,
        min: 1024,
    },
    userType: {
        type: String,
        required: true,
        min: 5,
        default: userTypes.participant
    },
    access: {
        type: String,
        default: accessTypes.unverified
    },
    scalesUsed: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Reporting Scale'
    }],
    created: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: String,
        min: 24
    }
});

module.exports = mongoose.model('User', userSchema);