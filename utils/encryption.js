const crypto = require('crypto');

// Ensure you have a strong encryption key in your .env file
// Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Encrypts sensitive data using AES-256-GCM
 * @param {string} text - Plain text to encrypt
 * @returns {string} - Encrypted data in format: iv:authTag:encryptedData
 */
const encrypt = (text) => {
    if (!text) return null;

    try {
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv(
            ALGORITHM,
            Buffer.from(ENCRYPTION_KEY, 'hex'),
            iv
        );

        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');

        const authTag = cipher.getAuthTag();

        // Return format: iv:authTag:encryptedData
        return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
    } catch (error) {
        console.error('Encryption error:', error);
        throw new Error('Failed to encrypt data');
    }
};

/**
 * Decrypts data encrypted with encrypt()
 * @param {string} encryptedData - Data in format: iv:authTag:encryptedData
 * @returns {string} - Decrypted plain text
 */
const decrypt = (encryptedData) => {
    if (!encryptedData) return null;

    try {
        const parts = encryptedData.split(':');
        if (parts.length !== 3) {
            throw new Error('Invalid encrypted data format');
        }

        const iv = Buffer.from(parts[0], 'hex');
        const authTag = Buffer.from(parts[1], 'hex');
        const encrypted = parts[2];

        const decipher = crypto.createDecipheriv(
            ALGORITHM,
            Buffer.from(ENCRYPTION_KEY, 'hex'),
            iv
        );

        decipher.setAuthTag(authTag);

        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');

        return decrypted;
    } catch (error) {
        console.error('Decryption error:', error);
        throw new Error('Failed to decrypt data');
    }
};

/**
 * Hashes data using SHA-256 (one-way, for searching encrypted fields)
 * @param {string} text - Text to hash
 * @returns {string} - Hashed value
 */
const hash = (text) => {
    if (!text) return null;
    return crypto.createHash('sha256').update(text).digest('hex');
};

/**
 * Anonymizes data by replacing with hash
 * Used for GDPR right to be forgotten while maintaining referential integrity
 * @param {string} data - Data to anonymize
 * @returns {string} - Anonymized data
 */
const anonymize = (data) => {
    if (!data) return null;
    const hash = crypto.createHash('sha256').update(data + Date.now()).digest('hex');
    return `ANONYMIZED_${hash.substring(0, 16)}`;
};

module.exports = {
    encrypt,
    decrypt,
    hash,
    anonymize
};
