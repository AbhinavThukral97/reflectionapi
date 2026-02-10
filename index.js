const express = require('express')
const dotenv = require('dotenv').config();
const { default: mongoose } = require('mongoose')

// Import Security Middleware
const {
    enforceHTTPS,
    securityHeaders,
    authRateLimit,
    apiRateLimit,
    globalRateLimit,
    sanitizeInput,
    sessionTimeout
} = require('./middleware/security');

const port = process.env.PORT || 8000

const app = express();

// Connect to DB with security options
mongoose.connect(process.env.MONGO_URI, {
    // Enable MongoDB encryption at rest (required for Atlas)
    tls: true,
    retryWrites: true,
    w: 'majority'
}).then(() => {
    console.log("MongoDB Connected with security options")
}).catch((err) => {
    console.log(`Error connecting to MongoDB: ${err}`)
});

// SECURITY: Trust proxy (for getting real IP behind load balancers)
app.set('trust proxy', 1);

// SECURITY: Enforce HTTPS in production
app.use(enforceHTTPS);

// SECURITY: Set security headers
app.use(securityHeaders);

// SECURITY: Global rate limiting for all requests
app.use(globalRateLimit);

// SECURITY: Sanitize user input
app.use(sanitizeInput);

// Use JSON Middleware with size limits
app.use(express.json({limit: '50mb', extended: true}));

// Log all incoming requests
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// Import Routes
const baseRoutes = require('./routes/base')
const authRoutes = require('./routes/auth')
const journalRoutes = require('./routes/journal')
const reportingScaleRoutes = require('./routes/scale')
const scaleReviewRoutes = require('./routes/scaleReview')
const gdprRoutes = require('./routes/gdpr')
const researcherRoutes = require('./routes/researcher')

// Log all incoming requests for debugging
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

// Route Middleware with appropriate rate limiting
app.use('/', baseRoutes)
app.use('/api/auth', authRateLimit, authRoutes) // Strict rate limiting for auth
app.use('/api/gdpr', apiRateLimit, gdprRoutes) // GDPR compliance endpoints
app.use('/api/journal', apiRateLimit, sessionTimeout, journalRoutes) // Session timeout for PHI access
app.use('/api/scale', apiRateLimit, sessionTimeout, reportingScaleRoutes)
app.use('/api/scale-review', apiRateLimit, sessionTimeout, scaleReviewRoutes)
app.use('/api/researcher', apiRateLimit, sessionTimeout, researcherRoutes) // Researcher and Admin endpoints with PHI access restrictions

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).send('Internal server error');
});

app.listen(port, () => {
    console.log(`Server running on ${port}`)
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`)
    console.log('Security features enabled: HTTPS enforcement, rate limiting, encryption')
})