const User = require('../db/models/User')
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const z = require("zod/v4");
const { accessTypes } = require('../utils/constants/access');
const { userTypes } = require('../utils/constants/user');
const { logAudit } = require('../utils/auditLogger');

const { ValidateUser, ValidateLoginAttempt } = require('../validation/user');

const registerUser = async (req, res) => {
    try {
        const value = await ValidateUser(req.body)
        if (!value.success) return res.status(400).send(z.prettifyError(value.error))

        // Check existing user by email
        const emailExists = await User.findOne({ email: value.data.email });
        if (emailExists) return res.status(400).send('User with this email already exists')

        // Hash phone to check for duplicates (since phone is encrypted)
        const crypto = require('crypto');
        const phoneHash = crypto.createHash('sha256').update(value.data.phone).digest('hex');
        const phoneExists = await User.findOne({ phoneHash });
        if (phoneExists) return res.status(400).send('User with this phone number already exists')

        // Password hash with bcrypt (NIST compliant)
        const salt = await bcrypt.genSalt(12); // Increased from 10 to 12 for better security
        const hashedPassword = await bcrypt.hash(value.data.password, salt);

        const user = new User({
            name: value.data.name,
            email: value.data.email,
            phone: value.data.phone, // Will be encrypted by pre-save hook (which also sets phoneHash)
            password: hashedPassword,
            userType: value.data.userType,
            access: accessTypes.enabled,
            createdBy: userTypes.admin,
            created: new Date(),
            gdprConsent: value.data.gdprConsent || false,
            dataProcessingConsent: value.data.dataProcessingConsent || false,
            gdprConsentDate: value.data.gdprConsent ? new Date() : null,
            lastPasswordChange: new Date(),
            dataRetentionDate: new Date(Date.now() + 7 * 365 * 24 * 60 * 60 * 1000) // 7 years (HIPAA requirement)
        });

        const savedUser = await user.save();

        // Log audit trail
        await logAudit({
            userId: savedUser._id,
            action: 'CREATE',
            resource: 'User',
            resourceId: savedUser._id,
            req,
            success: true,
            details: 'New user registered'
        });

        res.status(200).send(savedUser);
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).send('Registration failed');
    }
}

const login = async (req, res) => {
    try {
        const value = await ValidateLoginAttempt(req.body);
        if (!value.success) return res.status(400).send(z.prettifyError(value.error));

        // Check existing user by email
        const user = await User.findOne({ email: value.data.user });

        if (!user) {
            // Log failed login attempt
            await logAudit({
                userId: 'UNKNOWN',
                action: 'LOGIN_FAILED',
                resource: 'User',
                req,
                success: false,
                details: `Failed login attempt for: ${value.data.user}`
            });
            return res.status(400).send('Invalid credentials');
        }

        // Check if user is anonymized
        if (user.isAnonymized) {
            return res.status(403).send('This account has been deactivated');
        }

        // Validate password
        const validPassword = await bcrypt.compare(value.data.password, user.password);

        if (!validPassword) {
            // Log failed login attempt
            await logAudit({
                userId: user._id,
                action: 'LOGIN_FAILED',
                resource: 'User',
                resourceId: user._id,
                req,
                success: false,
                details: 'Invalid password'
            });
            return res.status(400).send('Invalid credentials');
        }

        // Check if GDPR consent is given (required for login)
        if (!user.gdprConsent || !user.dataProcessingConsent) {
            return res.status(403).send('You must provide consent to process your data before logging in.');
        }

        // Generate JWT token with additional security claims
        const token = jwt.sign(
            {
                _id: user._id,
                email: user.email,
                userType: user.userType
            },
            process.env.JWT_TOKEN_SECRET,
            {
                expiresIn: '8h', // Reduced from 1d for better security
                issuer: 'reflection-app',
                audience: 'reflection-api'
            }
        );

        // Update last login
        user.lastLogin = new Date();
        await user.save();

        // Log successful login
        await logAudit({
            userId: user._id,
            action: 'LOGIN',
            resource: 'User',
            resourceId: user._id,
            req,
            success: true,
            details: 'Successful login'
        });

        return res.header('auth-token', token).send({
            token,
            expiresIn: '8h',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                userType: user.userType,
                phase: user.phase,
                onboardingPreferences: user.onboardingPreferences
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).send('Login failed');
    }
}

const updatePreferences = async (req, res) => {
    try {
        const userId = req.user._id;
        const { journalFrequency, customFrequency, reminderTime, onboardingCompleted } = req.body;

        // Build update object for onboarding preferences
        const updateData = {};
        if (journalFrequency) {
            if (!['daily', 'twice-daily', 'weekly', 'custom'].includes(journalFrequency)) {
                return res.status(400).send('Invalid journal frequency');
            }
            updateData['onboardingPreferences.journalFrequency'] = journalFrequency;
        }

        if (customFrequency) {
            if (customFrequency.daysOfWeek) {
                if (!Array.isArray(customFrequency.daysOfWeek)) {
                    return res.status(400).send('daysOfWeek must be an array');
                }
                if (!customFrequency.daysOfWeek.every(day => day >= 0 && day <= 6)) {
                    return res.status(400).send('daysOfWeek must contain values between 0-6 (Sunday-Saturday)');
                }
                updateData['onboardingPreferences.customFrequency.daysOfWeek'] = customFrequency.daysOfWeek;
            }
            if (customFrequency.timesPerDay !== undefined) {
                if (customFrequency.timesPerDay < 1) {
                    return res.status(400).send('timesPerDay must be at least 1');
                }
                updateData['onboardingPreferences.customFrequency.timesPerDay'] = customFrequency.timesPerDay;
            }
        }

        if (reminderTime) {
            if (reminderTime.hour !== undefined) {
                if (reminderTime.hour < 0 || reminderTime.hour > 23) {
                    return res.status(400).send('Invalid hour (must be 0-23)');
                }
                updateData['onboardingPreferences.reminderTime.hour'] = reminderTime.hour;
            }
            if (reminderTime.minute !== undefined) {
                if (reminderTime.minute < 0 || reminderTime.minute > 59) {
                    return res.status(400).send('Invalid minute (must be 0-59)');
                }
                updateData['onboardingPreferences.reminderTime.minute'] = reminderTime.minute;
            }
        }

        if (onboardingCompleted !== undefined) {
            updateData['onboardingPreferences.onboardingCompleted'] = onboardingCompleted;
            if (onboardingCompleted) {
                updateData['onboardingPreferences.onboardingCompletedDate'] = new Date();
            }
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).send('No valid preferences provided');
        }

        const user = await User.findByIdAndUpdate(
            userId,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).send('User not found');
        }

        // Log audit trail
        await logAudit({
            userId: user._id,
            action: 'UPDATE',
            resource: 'UserPreferences',
            resourceId: user._id,
            req,
            success: true,
            details: 'User preferences updated'
        });

        res.status(200).send({
            message: 'Preferences updated successfully',
            preferences: user.onboardingPreferences
        });
    } catch (error) {
        console.error('Update preferences error:', error);
        res.status(500).send('Failed to update preferences');
    }
}

const getPreferences = async (req, res) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId).select('onboardingPreferences');

        if (!user) {
            return res.status(404).send('User not found');
        }

        res.status(200).send({
            preferences: user.onboardingPreferences
        });
    } catch (error) {
        console.error('Get preferences error:', error);
        res.status(500).send('Failed to fetch preferences');
    }
}

const getPhase = async (req, res) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId).select('phase');

        if (!user) {
            return res.status(404).send('User not found');
        }

        res.status(200).send({ phase: user.phase });
    } catch (error) {
        console.error('Get phase error:', error);
        res.status(500).send('Failed to get user phase');
    }
}

const setAllUsersPhase = async (req, res) => {
    try {
        const { phase } = req.body;

        if (!phase || ![1, 2].includes(phase)) {
            return res.status(400).send('Phase must be 1 or 2');
        }

        const result = await User.updateMany(
            {},
            { $set: { phase } }
        );

        // Log audit trail
        await logAudit({
            userId: req.user._id,
            action: 'UPDATE',
            resource: 'AllUsers',
            req,
            success: true,
            details: `Set all users to phase ${phase}. Updated ${result.modifiedCount} users.`
        });

        res.status(200).send({
            message: `Successfully set all users to phase ${phase}`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        console.error('Set all users phase error:', error);
        res.status(500).send('Failed to set phase for all users');
    }
}

const setUserPhase = async (req, res) => {
    try {
        const { userId, phase } = req.body;

        if (!userId) {
            return res.status(400).send('User ID is required');
        }

        if (!phase || ![1, 2].includes(phase)) {
            return res.status(400).send('Phase must be 1 or 2');
        }

        const user = await User.findByIdAndUpdate(
            userId,
            { $set: { phase } },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).send('User not found');
        }

        // Log audit trail
        await logAudit({
            userId: req.user._id,
            action: 'UPDATE',
            resource: 'User',
            resourceId: userId,
            req,
            success: true,
            details: `Set user ${userId} to phase ${phase}`
        });

        res.status(200).send({
            message: `Successfully set user to phase ${phase}`,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phase: user.phase
            }
        });
    } catch (error) {
        console.error('Set user phase error:', error);
        res.status(500).send('Failed to set user phase');
    }
}

const updatePhase = async (req, res) => {
    try {
        const { phase } = req.body;
        const userId = req.user._id;

        if (!phase || ![1, 2].includes(phase)) {
            return res.status(400).send('Phase must be 1 or 2');
        }

        const user = await User.findByIdAndUpdate(
            userId,
            { $set: { phase } },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).send('User not found');
        }

        // Log audit trail
        await logAudit({
            userId: user._id,
            action: 'UPDATE',
            resource: 'UserPhase',
            resourceId: user._id,
            req,
            success: true,
            details: `User updated their phase to ${phase}`
        });

        res.status(200).send({
            message: `Successfully updated phase to ${phase}`,
            phase: user.phase
        });
    } catch (error) {
        console.error('Update phase error:', error);
        res.status(500).send('Failed to update phase');
    }
}

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user._id;

        // Validate input
        if (!currentPassword || !newPassword) {
            return res.status(400).send('Current password and new password are required');
        }

        if (newPassword.length < 8) {
            return res.status(400).send('New password must be at least 8 characters long');
        }

        // Find user
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).send('User not found');
        }

        // Verify current password
        const validPassword = await bcrypt.compare(currentPassword, user.password);
        if (!validPassword) {
            // Log failed attempt
            await logAudit({
                userId: user._id,
                action: 'PASSWORD_CHANGE_FAILED',
                resource: 'User',
                resourceId: user._id,
                req,
                success: false,
                details: 'Invalid current password'
            });
            return res.status(400).send('Current password is incorrect');
        }

        // Check if new password is same as current
        const sameAsOld = await bcrypt.compare(newPassword, user.password);
        if (sameAsOld) {
            return res.status(400).send('New password must be different from current password');
        }

        // Hash new password
        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        // Update password
        user.password = hashedPassword;
        user.lastPasswordChange = new Date();
        await user.save();

        // Log successful password change
        await logAudit({
            userId: user._id,
            action: 'PASSWORD_CHANGE',
            resource: 'User',
            resourceId: user._id,
            req,
            success: true,
            details: 'Password changed successfully'
        });

        res.status(200).send({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).send('Failed to change password');
    }
}

module.exports = {
    registerUser,
    login,
    updatePreferences,
    getPreferences,
    getPhase,
    updatePhase,
    setAllUsersPhase,
    setUserPhase,
    changePassword
}