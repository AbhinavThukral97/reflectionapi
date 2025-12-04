# Security Setup Guide - GDPR & HIPAA Compliance

This application has been configured with comprehensive security features to comply with GDPR and HIPAA regulations.

## 🔐 Security Features Implemented

### 1. **Data Encryption**
- **Field-Level Encryption**: Sensitive data (phone numbers, journal descriptions) are encrypted using AES-256-GCM
- **Automatic Encryption/Decryption**: Mongoose hooks automatically encrypt data before saving and decrypt when retrieving
- **Password Hashing**: bcrypt with 12 salt rounds (NIST compliant)

### 2. **Audit Logging (HIPAA Requirement)**
- All access to PHI (Protected Health Information) is logged
- Logs include: user ID, action, resource, IP address, timestamp, success/failure
- Audit logs cannot be modified or deleted
- Stored in MongoDB `AuditLog` collection

### 3. **GDPR Compliance**
- **Right to Access**: Users can export all their data (`GET /api/gdpr/export`)
- **Right to be Forgotten**: Users can anonymize their data (`POST /api/gdpr/anonymize`)
- **Consent Management**: Track GDPR consent, data processing consent, marketing consent
- **Data Minimization**: Only collect necessary data
- **Data Retention**: 7-year retention policy (HIPAA requirement)

### 4. **Security Middleware**
- **HTTPS Enforcement**: Forces HTTPS in production
- **Security Headers**: CSP, HSTS, X-Frame-Options, etc.
- **Rate Limiting**: Prevents brute force attacks
  - Auth endpoints: 5 requests per 15 minutes
  - API endpoints: 100 requests per 15 minutes
- **Input Sanitization**: Prevents MongoDB injection attacks
- **Session Timeout**: 30-minute inactivity timeout

### 5. **JWT Token Security**
- Token expiration: 8 hours
- Includes issuer and audience claims
- Signed with strong secret key

## ⚙️ Setup Instructions

### Step 1: Generate Encryption Key

Run this command to generate a secure encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and add it to your `.env` file:

```env
ENCRYPTION_KEY=your_generated_key_here
```

⚠️ **CRITICAL**: Never commit this key to version control. Keep it secret and secure.

### Step 2: Configure Environment Variables

Copy `.env.example` to `.env` and fill in all values:

```bash
cp .env.example .env
```

Required variables:
- `MONGO_URI`: MongoDB connection string (use MongoDB Atlas with encryption at rest)
- `JWT_TOKEN_SECRET`: Strong secret for JWT signing
- `ENCRYPTION_KEY`: 64-character hex string (from Step 1)
- `AWS_*`: AWS credentials for S3 media storage
- `NODE_ENV`: Set to `production` in production

### Step 3: MongoDB Configuration

For HIPAA compliance, enable MongoDB encryption at rest:

1. Use MongoDB Atlas (4.2+) with encryption at rest enabled
2. Enable SSL/TLS connections
3. Use authentication and role-based access control
4. Configure IP whitelisting

### Step 4: HTTPS/TLS Setup

In production, you MUST use HTTPS:

1. Obtain SSL/TLS certificates (Let's Encrypt, AWS Certificate Manager, etc.)
2. Configure your reverse proxy (nginx, Apache) or load balancer with HTTPS
3. Set `NODE_ENV=production` in your environment
4. The app will enforce HTTPS automatically

Example nginx configuration:

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:8000;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Host $host;
    }
}
```

### Step 5: S3 Bucket Security

Configure your S3 bucket for HIPAA compliance:

1. Enable bucket encryption (AES-256 or AWS KMS)
2. Enable versioning
3. Configure bucket policy to restrict access
4. Enable access logging
5. Use IAM roles with minimal permissions

Example S3 bucket policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RequireEncryption",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::your-bucket/*",
      "Condition": {
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption": "AES256"
        }
      }
    }
  ]
}
```

## 🔍 Testing Security Features

### Test Encryption

```javascript
const { encrypt, decrypt } = require('./utils/encryption');

const original = "Sensitive data";
const encrypted = encrypt(original);
console.log("Encrypted:", encrypted);

const decrypted = decrypt(encrypted);
console.log("Decrypted:", decrypted);
```

### Test Audit Logging

Check the `AuditLog` collection in MongoDB after user actions:

```javascript
db.auditlogs.find({ userId: "user_id" }).sort({ timestamp: -1 }).limit(10)
```

### Test Rate Limiting

Make repeated requests to auth endpoints:

```bash
for i in {1..6}; do
  curl -X POST http://localhost:8000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"user":"test@example.com","password":"wrong"}'
done
```

The 6th request should return HTTP 429 (Too Many Requests).

## 📋 GDPR Compliance Checklist

- ✅ Data encryption at rest and in transit
- ✅ User consent tracking
- ✅ Right to access (data export)
- ✅ Right to be forgotten (anonymization)
- ✅ Right to rectification (update endpoints)
- ✅ Data portability (JSON export)
- ✅ Privacy by design
- ✅ Audit trail

## 🏥 HIPAA Compliance Checklist

- ✅ Access controls (authentication + authorization)
- ✅ Audit logging (all PHI access tracked)
- ✅ Data encryption (AES-256-GCM)
- ✅ Automatic logout (30-min timeout)
- ✅ Unique user identification
- ✅ Emergency access procedures (admin accounts)
- ✅ Data backup and recovery (MongoDB)
- ✅ 7-year data retention

## 🚨 Important Notes

### What is Encrypted
- User phone numbers (field-level)
- Journal descriptions (PHI)
- Data in transit (HTTPS/TLS)
- S3 media files (server-side encryption)

### What is NOT Encrypted
- Emails (used for login, needs to be searchable)
- User names (needed for display)
- Journal metadata (dates, values, tags)
- Audit logs (needed for compliance review)

### Password Requirements

Enforce strong passwords in your validation:
- Minimum 12 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character

### Data Retention

- User data: 7 years after last activity
- Audit logs: Permanent (HIPAA requirement)
- Anonymized data: Can be deleted after retention period

## 🔄 Regular Maintenance

### Weekly
- Review failed login attempts in audit logs
- Check rate limiting effectiveness

### Monthly
- Review user consent status
- Audit encryption key security
- Check for security updates

### Quarterly
- Security audit and penetration testing
- Review data retention and deletion
- Update compliance documentation

## 📞 Incident Response

If a security breach occurs:

1. **Immediate**: Disconnect affected systems
2. **Document**: Log all details in audit trail
3. **Notify**: Inform affected users within 72 hours (GDPR) or 60 days (HIPAA)
4. **Remediate**: Fix vulnerability and restore from backup if needed
5. **Report**: File breach notifications with regulators

## 🔗 Additional Resources

- [GDPR Official Text](https://gdpr.eu/)
- [HIPAA Security Rule](https://www.hhs.gov/hipaa/for-professionals/security/index.html)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)

## 📝 API Endpoints for GDPR

### Export User Data
```bash
GET /api/gdpr/export
Headers: auth-token: <jwt_token>
```

### Anonymize User Data (Right to be Forgotten)
```bash
POST /api/gdpr/anonymize
Headers: auth-token: <jwt_token>
```

### Get Consent Status
```bash
GET /api/gdpr/consent
Headers: auth-token: <jwt_token>
```

### Update Consent
```bash
POST /api/gdpr/consent
Headers: auth-token: <jwt_token>
Content-Type: application/json

{
  "gdprConsent": true,
  "dataProcessingConsent": true,
  "marketingConsent": false
}
```
