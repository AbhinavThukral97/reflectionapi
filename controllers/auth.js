const User = require('../db/models/User')
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const z = require("zod/v4");
const { accessTypes } = require('../utils/constants/access');
const { userTypes } = require('../utils/constants/user');

const { ValidateUser, ValidateLoginAttempt } = require('../validation/user');

const registerUser = async (req, res) => {
    const value = await ValidateUser(req.body)
    if (!value.success) return res.status(400).send(z.prettifyError(value.error))
    // Check existing user
    const emailExists = await User.findOne({ email: value.data.email });
    const phoneExists = await User.findOne({ phone: value.data.phone });
    if (emailExists || phoneExists) return res.status(400).send('User with this email or phone number already exists')

    // Password hash
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(value.data.password, salt);

    const user = new User({
        name: value.data.name,
        email: value.data.email,
        phone: value.data.phone,
        password: hashedPassword,
        userType: value.data.user,
        access: accessTypes.enabled,
        createdBy: userTypes.admin,
        created: new Date()
    });
    const savedUser = await user.save();
    res.status(200).send(savedUser);
}

const login = async (req, res) => {
    const value = await ValidateLoginAttempt(req.body);
    if (!value.success) return res.status(400).send(z.prettifyError(value.error));
    // Check existing user
    const emailExists = await User.findOne({ email: value.data.user });
    const phoneExists = await User.findOne({ phone: value.data.user });
    if (emailExists || phoneExists) {
        const password = emailExists ? emailExists.password : phoneExists.password;
        const validPassword = await bcrypt.compare(value.data.password, password);
        if (!validPassword) return res.status(400).send('Invalid password');
        else {
            const user = emailExists ? emailExists : phoneExists;
            const token = jwt.sign({ _id: user._id }, process.env.JWT_TOKEN_SECRET, { expiresIn: '1d' });
            return res.header('auth-token', token).send(token);
        }
    }
    return res.status(400).send('User with this email or phone number was not found')
}

module.exports = {
    registerUser,
    login
}