const mongoose = require('mongoose');
const crypto = require('crypto');
const User = require('./db/models/User');
const { decrypt } = require('./utils/encryption');
require('dotenv').config();

/**
 * Script to update existing users with GDPR/HIPAA compliance fields
 * This is a one-time migration script
 *
 * Usage: node updateExistingUsers.js
 */

async function updateExistingUsers() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to database');

        // Find all users that need updating
        const usersToUpdate = await User.find({
            $or: [
                { gdprConsent: { $ne: true } },
                { dataProcessingConsent: { $ne: true } },
                { gdprConsentDate: { $exists: false } },
                { lastPasswordChange: { $exists: false } },
                { dataRetentionDate: { $exists: false } },
                { phoneHash: { $exists: false } }
            ]
        });

        console.log(`Found ${usersToUpdate.length} users to update`);

        if (usersToUpdate.length === 0) {
            console.log('No users need updating');
            await mongoose.connection.close();
            return;
        }

        // Update each user individually to handle phoneHash
        let updatedCount = 0;
        for (const user of usersToUpdate) {
            try {
                // Generate phoneHash if missing
                if (!user.phoneHash && user.phone) {
                    let phoneToHash;

                    // Check if phone is already encrypted (contains ':' delimiter)
                    if (user.phone.includes(':')) {
                        // Phone is encrypted, decrypt it
                        phoneToHash = decrypt(user.phone);
                    } else {
                        // Phone is not encrypted yet, use as-is
                        phoneToHash = user.phone;
                    }

                    user.phoneHash = crypto.createHash('sha256').update(phoneToHash).digest('hex');
                }

                // Set GDPR/HIPAA fields
                user.gdprConsent = true;
                user.dataProcessingConsent = true;
                user.gdprConsentDate = user.gdprConsentDate || new Date();
                user.lastPasswordChange = user.lastPasswordChange || new Date();
                user.dataRetentionDate = user.dataRetentionDate || new Date(Date.now() + 7 * 365 * 24 * 60 * 60 * 1000); // 7 years
                user.marketingConsent = user.marketingConsent !== undefined ? user.marketingConsent : false;
                user.isAnonymized = user.isAnonymized !== undefined ? user.isAnonymized : false;

                await user.save();
                updatedCount++;
                console.log(`Updated user: ${user.email}`);
            } catch (err) {
                console.error(`Failed to update user ${user.email}:`, err.message);
            }
        }

        console.log(`Successfully updated ${updatedCount} users`);
        console.log('Update complete!');

        // Close connection
        await mongoose.connection.close();
        console.log('Database connection closed');
    } catch (error) {
        console.error('Error updating users:', error);
        process.exit(1);
    }
}

// Run the update
updateExistingUsers();
