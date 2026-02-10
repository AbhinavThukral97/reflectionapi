const jwt = require('jsonwebtoken')
const User = require('../db/models/User');
const { userTypes } = require('../utils/constants/user');

const adminOrResearcher = async (req, res, next) => {
    const token = req.header('auth-token');
    if(!token) return res.status(401).send('Please login to access this page.');
    try {
        const verified = jwt.verify(token, process.env.JWT_TOKEN_SECRET);
        const fetchUser = await User.findById(verified._id);
        if(fetchUser.userType !== userTypes.admin && fetchUser.userType !== userTypes.researcher) {
            return res.status(401).send('Unauthorized request for this account');
        } else {
            req.user = verified;
            next();
        }
    } catch(err) {
        res.status(498).send('Invalid user token.');
    }
}

module.exports = adminOrResearcher;
