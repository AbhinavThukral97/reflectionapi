/**
 * Security middleware for GDPR and HIPAA compliance
 */

/**
 * Enforce HTTPS in production
 */
const enforceHTTPS = (req, res, next) => {
    if (process.env.NODE_ENV === 'production' && !req.secure && req.get('x-forwarded-proto') !== 'https') {
        return res.status(403).send('HTTPS is required for secure communication');
    }
    next();
};

/**
 * Security headers middleware
 * Sets various security headers to protect against common vulnerabilities
 */
const securityHeaders = (req, res, next) => {
    // Prevent clickjacking
    res.setHeader('X-Frame-Options', 'DENY');

    // Prevent MIME type sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Enable XSS protection
    res.setHeader('X-XSS-Protection', '1; mode=block');

    // Strict Transport Security (HSTS) - force HTTPS
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }

    // Content Security Policy
    res.setHeader('Content-Security-Policy', "default-src 'self'");

    // Referrer Policy
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Permissions Policy (formerly Feature-Policy)
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

    next();
};

/**
 * Rate limiting store (in-memory, use Redis in production)
 */
const rateLimitStore = new Map();

/**
 * Rate limiting middleware to prevent brute force attacks
 * HIPAA requires protection against unauthorized access attempts
 * Privacy-preserving: Uses hashed identifiers instead of storing raw IPs
 */
const rateLimit = (options = {}) => {
    const {
        windowMs = 15 * 60 * 1000, // 15 minutes
        maxRequests = 1000, // limit each IP to 200 requests per windowMs
        maxRequestsResearcher = 1000, // Higher limit for researchers
        maxRequestsAdmin = 2000, // Higher limit for admins
        message = 'Too many requests, please try again later.',
        skipSuccessfulRequests = false
    } = options;

    return (req, res, next) => {
        const crypto = require('crypto');
        const { userTypes } = require('../utils/constants/user');

        // Use user ID if authenticated, otherwise use hashed IP
        // This way we never store raw IP addresses
        let identifier;
        if (req.user && req.user._id) {
            identifier = req.user._id.toString();
        } else {
            const ip = req.ip || req.connection.remoteAddress || 'unknown';
            // Hash the IP address so we don't store it directly
            identifier = crypto.createHash('sha256').update(ip + process.env.RATE_LIMIT_SALT || 'default-salt').digest('hex');
        }

        // Determine rate limit based on user type
        let effectiveMaxRequests = maxRequests;
        if (req.user && req.user.userType) {
            if (req.user.userType === userTypes.admin) {
                effectiveMaxRequests = maxRequestsAdmin;
            } else if (req.user.userType === userTypes.researcher) {
                effectiveMaxRequests = maxRequestsResearcher;
            }
        }

        const now = Date.now();

        // Get or create record for this identifier
        let record = rateLimitStore.get(identifier);

        if (!record) {
            record = { count: 0, resetTime: now + windowMs };
            rateLimitStore.set(identifier, record);
        }

        // Reset if window has passed
        if (now > record.resetTime) {
            record.count = 0;
            record.resetTime = now + windowMs;
        }

        // Check if limit exceeded
        if (record.count >= effectiveMaxRequests) {
            res.setHeader('Retry-After', Math.ceil((record.resetTime - now) / 1000));
            return res.status(429).send(message);
        }

        // Increment counter
        record.count++;

        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', effectiveMaxRequests);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, effectiveMaxRequests - record.count));
        res.setHeader('X-RateLimit-Reset', new Date(record.resetTime).toISOString());

        next();
    };
};

/**
 * Strict rate limiting for authentication endpoints
 */
const authRateLimit = rateLimit({
    windowMs: process.env.NODE_ENV === 'development' ? 1000 : 15 * 60 * 1000, // 1 second in dev, 15 minutes in production
    maxRequests: process.env.NODE_ENV === 'development' ? 1000 : 5, // 1000 attempts in dev, 5 in production
    message: 'Too many login attempts, please try again after 15 minutes.'
});

/**
 * Standard rate limiting for API endpoints
 */
const apiRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    maxRequests: 200
});

/**
 * Global rate limiting for all endpoints (catch-all)
 * More generous than specific endpoint limits
 */
const globalRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 400, // Higher limit for general use
    maxRequestsResearcher: 2000, // Even higher for researchers
    maxRequestsAdmin: 4000, // Highest for admins
    message: 'Too many requests from this IP, please try again later.'
});

/**
 * Sanitize user input to prevent injection attacks
 */
const sanitizeInput = (req, res, next) => {
    // Remove any potential MongoDB operators from request body
    const sanitize = (obj) => {
        if (typeof obj !== 'object' || obj === null) return obj;

        Object.keys(obj).forEach(key => {
            if (key.startsWith('$')) {
                delete obj[key];
            } else if (typeof obj[key] === 'object') {
                sanitize(obj[key]);
            }
        });

        return obj;
    };

    if (req.body) {
        req.body = sanitize(req.body);
    }

    if (req.query) {
        req.query = sanitize(req.query);
    }

    if (req.params) {
        req.params = sanitize(req.params);
    }

    next();
};

/**
 * Session timeout middleware
 * HIPAA requires automatic logout after period of inactivity
 */
const sessionStore = new Map();
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

const sessionTimeout = (req, res, next) => {
    if (!req.user || !req.user._id) {
        return next();
    }

    const userId = req.user._id;
    const now = Date.now();
    const session = sessionStore.get(userId);

    if (session && (now - session.lastActivity) > SESSION_TIMEOUT) {
        sessionStore.delete(userId);
        return res.status(401).send('Session expired due to inactivity. Please log in again.');
    }

    // Update last activity
    sessionStore.set(userId, { lastActivity: now });

    next();
};

/**
 * Clean up old rate limit records (call this periodically)
 */
const cleanupRateLimitStore = () => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
        if (now > record.resetTime) {
            rateLimitStore.delete(key);
        }
    }
};

// Clean up every hour
setInterval(cleanupRateLimitStore, 60 * 60 * 1000);

module.exports = {
    enforceHTTPS,
    securityHeaders,
    rateLimit,
    authRateLimit,
    apiRateLimit,
    globalRateLimit,
    sanitizeInput,
    sessionTimeout
};
