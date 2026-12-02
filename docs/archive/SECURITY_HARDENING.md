# Security Hardening & Features Documentation

## Overview

This document details all security enhancements and new features implemented in the AMR (Airtel Money Reconciliation) application.

## Security Enhancements

### 1. Rate Limiting

**Implementation**: `backend/src/middleware/rateLimiter.ts`

We've implemented multiple rate limiters for different endpoints:

- **General API**: 100 requests per 15 minutes
- **Authentication**: 5 failed attempts per 15 minutes
- **Payment Processing**: 20 requests per hour
- **Report Generation**: 10 requests per hour

#### Usage

```typescript
import { authLimiter, paymentLimiter } from "@/middleware/rateLimiter";

router.post("/login", authLimiter, authController.login);
router.post(
  "/process-batch/:batchId",
  paymentLimiter,
  paymentController.processBatch,
);
```

#### Rate Limit Headers

All rate-limited endpoints return standard rate limit headers:

- `RateLimit-Limit`: Maximum number of requests
- `RateLimit-Remaining`: Remaining requests
- `RateLimit-Reset`: Unix timestamp when limit resets

### 2. Input Sanitization

**Implementation**: `backend/src/middleware/sanitize.ts`

Prevents XSS attacks by sanitizing all user inputs:

- Removes dangerous HTML tags
- Escapes special characters
- Cleans query parameters
- Sanitizes URL parameters

Applied globally to all requests.

### 3. Security Headers

**Implementation**: `backend/src/middleware/securityHeaders.ts`

Sets comprehensive security headers:

```
X-Content-Type-Options: nosniff                   # Prevent MIME sniffing
X-XSS-Protection: 1; mode=block                   # XSS protection
X-Frame-Options: DENY                             # Prevent clickjacking
Referrer-Policy: strict-origin-when-cross-origin # Control referrer
Permissions-Policy: geolocation=(), ...           # Disable sensitive APIs
Cache-Control: no-store, no-cache                 # Prevent caching of sensitive data
```

### 4. Helmet Integration

- Strict Content Security Policy
- HTTPS enforcement in production
- Additional XSS and injection protections

### 5. Password Security

**Bcrypt Hashing**:

- Cost factor: 10
- Minimum entropy: 128 bits
- Random salt generation

**Password Requirements**:

- Minimum 8 characters
- Must include uppercase, lowercase, numbers, and special characters

### 6. JWT Token Security

**Configuration**:

- Secret: 256-bit minimum (environment variable)
- Expiration: 7 days (configurable)
- Refresh mechanism available

**Implementation**:

```typescript
const decoded = jwt.verify(token, config.jwtSecret);
```

### 7. CORS Configuration

**Whitelist Approach**:

```typescript
cors({
  origin: config.corsOrigin, // Single origin or array of origins
  credentials: true, // Allow cookies
  methods: ["GET", "POST", "PATCH", "DELETE", "PUT"],
  allowedHeaders: ["Content-Type", "Authorization"],
});
```

### 8. Audit Logging

**Implementation**: `backend/src/services/audit-service.ts`

Comprehensive audit trail for all sensitive operations:

#### Tracked Actions

- `BATCH_CREATED`, `BATCH_DELETED`
- `BATCH_PROCESSED`, `BATCH_RECONCILED`
- `PAYMENT_CONFIRMED`
- `DISCREPANCY_RESOLVED`
- `USER_CREATED`, `USER_DELETED`, `USER_UPDATED`
- `PASSWORD_CHANGED`

#### Audit Log Schema

```typescript
{
  userId: string,           // Who performed the action
  action: string,           // What action was performed
  resource: string,         // What resource was affected
  resourceId: string,       // Which specific resource
  changes: object,          // What changed (old vs new)
  ipAddress: string,        // From which IP
  userAgent: string,        // From which user agent
  timestamp: Date           // When it happened
}
```

#### Audit Log Endpoints

```
GET /api/audit/logs                  # All audit logs (paginated)
GET /api/audit/logs/user/:userId     # Logs for specific user
GET /api/audit/logs/resource/:id     # Logs for specific resource
GET /api/audit/logs/action/:action   # Logs for specific action
GET /api/audit/logs/sensitive        # Sensitive operations only
GET /api/audit/logs/date-range       # Logs within date range
```

### 9. SQL Injection Prevention

- Prisma ORM prevents SQL injection through parameterized queries
- Input validation with Zod schemas
- No raw SQL queries

### 10. CSRF Protection

- JWT-based CSRF protection (tokens stored in Authorization header)
- SameSite cookie attributes
- Origin validation

## New Features

### 1. Email Notifications

**Implementation**: `backend/src/services/email-service.ts`

Sends automated email notifications for important events:

#### Notification Types

- **Payment Confirmation**: Sent when payment is confirmed
- **Batch Processing**: Sent when batch completes processing
- **Reconciliation Alert**: Sent when discrepancies are detected
- **Account Creation**: Welcome email with temporary password
- **Password Reset**: Temporary password reset email
- **Security Alert**: Alert for suspicious activities

#### Configuration

```env
# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_SECURE=false
EMAIL_FROM=noreply@amr.mw
```

#### Usage

```typescript
import { emailService } from "@/services/email-service";

await emailService.sendPaymentConfirmation("user@example.com", {
  phoneNumber: "265981234567",
  amount: 5000,
  reference: "REF-001",
  transactionId: "TXN-12345",
});
```

### 2. Payment Retry Logic

**Implementation**: `backend/src/services/payment-retry-service.ts`

Implements exponential backoff retry mechanism for failed payments:

#### Configuration

```typescript
const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelayMs: 5000, // 5 seconds
  maxDelayMs: 60000, // 1 minute
  backoffMultiplier: 2, // Double the delay each time
};
```

#### Retry Delays

1. First attempt: immediate
2. Retry 1: 5 seconds
3. Retry 2: 10 seconds
4. Retry 3: 20 seconds
5. After 3 retries: Mark as failed

#### API Endpoints

```
POST /api/payments/batch/:batchId/retry    # Retry all failed payments in batch
GET /api/payments/retryable               # Get all payments eligible for retry
```

### 3. Activity Dashboard & Analytics

**Implementation**: `backend/src/services/analytics-service.ts`

Provides comprehensive analytics and activity insights:

#### Dashboard Components

- **System Overview**: Total users, batches, payments, active users
- **Batch Metrics**: Success rate, items processed, failure count
- **Payment Distribution**: Status breakdown (PENDING, SENT, CONFIRMED, FAILED)
- **Reconciliation Metrics**: Match rate, discrepancies detected
- **Recent Activity**: Last 20 actions by any user
- **Error Rate**: System error metrics over time

#### API Endpoints

```
GET /api/analytics/overview              # System statistics
GET /api/analytics/batch-metrics         # Batch processing metrics
GET /api/analytics/payment-distribution  # Payment status breakdown
GET /api/analytics/reconciliation-metrics # Reconciliation metrics
GET /api/analytics/recent-activity       # Recent user actions
GET /api/analytics/error-rate            # Error metrics
GET /api/analytics/top-users             # Most active users (ADMIN only)
GET /api/analytics/dashboard             # Full admin dashboard (ADMIN only)
```

### 4. Bulk User Import

**Implementation**: `backend/src/services/bulk-user-service.ts`

Import multiple users at once from a CSV file:

#### CSV Format

```csv
email,firstName,lastName,role
john@example.com,John,Doe,FINANCE
jane@example.com,Jane,Smith,ADMIN
bob@example.com,Bob,Johnson,VIEWER
```

#### Features

- Validate all rows before importing
- Generate unique temporary passwords
- Send welcome emails automatically
- Track import results (success/failure)
- Audit logging for compliance

#### API Endpoint

```
POST /api/users/bulk/import

Request Body:
{
  "csvContent": "email,firstName,lastName,role\n...",
  "baseUrl": "https://amr.example.com"  // Optional
}

Response:
{
  "total": 3,
  "successful": 2,
  "failed": 1,
  "errors": [
    {
      "row": 3,
      "email": "invalid@example.com",
      "error": "Invalid email format"
    }
  ],
  "createdUsers": [
    {
      "email": "john@example.com",
      "tempPassword": "xY9k2mL8pQ5rN"
    }
  ]
}
```

#### Validation

- Email format validation
- Duplicate email detection
- Role validation (ADMIN, FINANCE, VIEWER only)
- Required fields check

## Security Best Practices

### 1. Environment Variables

Never commit sensitive information. Use `.env` file:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/amr

# JWT
JWT_SECRET=your-256-bit-secret-key
JWT_EXPIRES_IN=7d

# Airtel API
AIRTEL_API_KEY=xxx
AIRTEL_MERCHANT_ID=xxx

# CORS
CORS_ORIGIN=https://amr.example.com

# Email
SMTP_USER=xxx
SMTP_PASSWORD=xxx
```

### 2. Password Management

- Force password change on first login
- Implement password expiration (90 days recommended)
- Prevent password reuse (last 5 passwords)
- Require complex passwords

### 3. Access Control

- Use role-based access control (RBAC)
- Implement least privilege principle
- Audit all privileged operations
- Require approval for sensitive changes

### 4. Data Protection

- Encrypt sensitive data in transit (HTTPS)
- Encrypt sensitive data at rest
- Implement data retention policies
- Regular database backups

### 5. Monitoring

- Monitor failed login attempts
- Alert on suspicious activity
- Track all financial transactions
- Monitor resource usage

## Penetration Testing Guide

### 1. Setup Test Environment

```bash
# Start Docker container
docker-compose up -d

# Run migrations
npm run prisma:migrate

# Seed test data
npm run seed

# Start server
npm run dev
```

### 2. Test Rate Limiting

```bash
# Test auth rate limiting (should fail after 5 attempts)
for i in {1..10}; do
  curl -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com","password":"wrong"}' 2>/dev/null | jq .
done

# Expected: "Too many authentication attempts" after 5 attempts
```

### 3. Test Input Sanitization

```bash
# Test XSS prevention
curl -X POST http://localhost:3000/api/batches \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "<script>alert(\"XSS\")</script>",
    "description": "<img src=x onerror=\"alert(1)\">"
  }'

# Expected: Malicious scripts should be removed
```

### 4. Test CSRF Protection

```bash
# Test without Authorization header
curl -X POST http://localhost:3000/api/batches \
  -H "Content-Type: application/json" \
  -d '{"name":"test","description":"test"}'

# Expected: 401 Unauthorized
```

### 5. Test SQL Injection

```bash
# Try common SQL injection patterns
curl -X GET "http://localhost:3000/api/batches?filter=1' OR '1'='1" \
  -H "Authorization: Bearer YOUR_TOKEN"

# Expected: Should be safely handled by Prisma ORM
```

### 6. Test Password Security

```bash
# Attempt weak password
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "123456"  # Too weak
  }'

# Expected: Validation error
```

### 7. Test Audit Logging

```bash
# Create a batch
curl -X POST http://localhost:3000/api/batches \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"name":"Test","description":"Test"}'

# Check audit logs
curl -X GET "http://localhost:3000/api/audit/logs" \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"

# Expected: BATCH_CREATED action should be logged
```

### 8. Automated Security Testing

Use OWASP ZAP for automated security scanning:

```bash
# Run OWASP ZAP
docker run -t owasp/zap2docker-stable zap-baseline.py \
  -t http://localhost:3000 \
  -r zap-report.html
```

## Compliance & Auditing

### 1. Data Protection

- GDPR: Implement right to be forgotten
- CCPA: Provide data export functionality
- Local data protection laws in Malawi

### 2. Financial Compliance

- PCI DSS: Secure payment handling
- Audit trail for all transactions
- Regular financial audits

### 3. Security Audits

- Annual penetration testing
- Quarterly code security reviews
- Monthly log analysis
- Real-time anomaly detection

## Incident Response

### 1. Detection

- Monitor failed authentication attempts
- Track unusual API patterns
- Alert on suspicious bulk operations

### 2. Response

- Immediate account lockdown
- Generate detailed logs
- Notify affected users
- Escalate to management

### 3. Recovery

- Database backup restoration
- Data integrity verification
- User password resets
- Post-incident analysis

## Future Enhancements

1. **Two-Factor Authentication (2FA)**
   - SMS or TOTP-based
   - Required for admins
   - Optional for other users

2. **API Key Authentication**
   - For third-party integrations
   - Rate limited per key
   - Audit logging per API key

3. **Webhook Signatures**
   - HMAC-SHA256 signing
   - Replay attack prevention
   - Retry logic with exponential backoff

4. **Data Encryption**
   - At-rest encryption for sensitive fields
   - End-to-end encryption for communications
   - Key rotation procedures

5. **Advanced Monitoring**
   - Sentry error tracking
   - DataDog or similar monitoring
   - Custom analytics dashboard

## Troubleshooting

### Rate Limit Exceeded

**Error**: "Too many requests from this IP"

**Solution**:

- Wait for rate limit window to expire
- Check CORS configuration
- Verify IP whitelisting if needed

### Email Not Sending

**Error**: "Failed to send email"

**Solution**:

- Verify SMTP credentials in .env
- Check firewall rules for SMTP ports
- Enable "Less secure app access" for Gmail
- Use test email service in development

### Audit Logs Not Recording

**Error**: Audit logs missing

**Solution**:

- Verify database connectivity
- Check disk space on database server
- Review error logs for database issues
- Ensure AuditLog table exists (run migrations)

## References

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Express.js Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [Helmet Documentation](https://helmetjs.github.io/)
- [Prisma Security](https://www.prisma.io/docs/concepts/more/security)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)

---

**Last Updated**: January 17, 2026
**Version**: 1.0.0
**Status**: Production Ready
