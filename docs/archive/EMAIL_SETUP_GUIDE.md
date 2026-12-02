# Email Service Setup Guide

## Overview

The Airtel Money Reconciliation (AMR) platform now includes a comprehensive email service for:

- **OTP Delivery** - Two-factor authentication codes
- **Invoice Notifications** - Billing notifications
- **Security Alerts** - Account security notifications
- **Welcome Emails** - New user onboarding
- **Password Reset** - Account recovery

## Quick Start (Development)

### Option 1: Ethereal Test Account (Easiest - No Configuration)

For **development and testing**, the system automatically uses Ethereal's free test email service.

**No environment variables needed!** Just run:

```bash
npm run dev
```

When an email is triggered:

- A test email account is created automatically
- Emails are captured in Ethereal's interface
- You can view previews at https://ethereal.email/messages

### Option 2: Gmail SMTP

For testing with a real Gmail account:

#### Step 1: Create Gmail App Password

1. Go to [Google Account Security](https://myaccount.google.com/security)
2. Enable 2FA if not already enabled
3. Go to "App passwords" section
4. Select "Mail" and "Windows Computer"
5. Generate app password (16 characters)

#### Step 2: Update .env

```bash
# .env
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="your-email@gmail.com"
SMTP_PASSWORD="your-16-char-app-password"
EMAIL_FROM="your-email@gmail.com"
```

#### Step 3: Test

```bash
npm run dev
```

## Production Setup

### Option 1: SendGrid (Recommended)

**Why SendGrid?** Reliable, affordable, great uptime, good documentation.

#### Step 1: Create SendGrid Account

1. Sign up at [SendGrid](https://sendgrid.com)
2. Create API key in Settings → API Keys
3. Verify sender email address

#### Step 2: Update .env

```bash
# .env or .env.production
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="apikey"  # Literally "apikey"
SMTP_PASSWORD="SG.your-sendgrid-api-key"
EMAIL_FROM="noreply@yourdomain.com"
APP_URL="https://yourdomain.com"
NODE_ENV="production"
```

#### Step 3: Test Connection

```bash
npm run test:email
```

### Option 2: AWS SES

#### Step 1: Setup AWS SES

1. Go to AWS SES console
2. Verify sender email (or entire domain)
3. Request production access (if in sandbox)
4. Create SMTP credentials

#### Step 2: Update .env

```bash
SMTP_HOST="email-smtp.region.amazonaws.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="your-smtp-username"
SMTP_PASSWORD="your-smtp-password"
EMAIL_FROM="verified-sender@domain.com"
```

### Option 3: Mailgun

#### Step 1: Setup Mailgun Account

1. Sign up at [Mailgun](https://mailgun.com)
2. Get SMTP credentials
3. Verify domain

#### Step 2: Update .env

```bash
SMTP_HOST="smtp.mailgun.org"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="postmaster@yourdomain.com"
SMTP_PASSWORD="your-mailgun-password"
EMAIL_FROM="noreply@yourdomain.com"
```

## Email Templates

### 1. OTP Email (Two-Factor Authentication)

**Triggered when:**

- User enables 2FA
- User logs in and 2FA is enabled

**Content:**

- 6-digit OTP code
- Expiry time (10 minutes)
- Security warning

**API:**

```typescript
await emailService.sendOTPEmail(email, {
  otp: "123456",
  expiryMinutes: 10,
});
```

### 2. Invoice Email

**Triggered when:**

- Invoice is generated and sent to customer
- Monthly subscription invoice created

**Content:**

- Invoice number
- Amount in MWK
- Due date
- Organization name
- Link to billing page

**API:**

```typescript
await emailService.sendInvoiceEmail(email, {
  invoiceNumber: "INV-2024-001",
  amount: 50000,
  dueDate: new Date(),
  organizationName: "NGO Name",
});
```

### 3. Welcome Email

**Triggered when:**

- New user account created

**Content:**

- Welcome message
- Getting started guide
- Feature highlights
- Call to action

**API:**

```typescript
await emailService.sendWelcomeEmail(email, {
  firstName: "John",
});
```

### 4. Security Alert Email

**Triggered when:**

- 2FA is disabled
- Suspicious login detected
- Password reset initiated

**Content:**

- Alert type
- Timestamp
- IP address (if available)
- Recommended actions

**API:**

```typescript
await emailService.send2FADisabledAlert(email, {
  timestamp: new Date(),
  ipAddress: "192.168.1.1",
});
```

## Integration Points

### 2FA Setup Routes

```
POST /api/auth/2fa/setup
POST /api/auth/2fa/verify
GET  /api/auth/login/request-otp  (sends OTP email)
POST /api/auth/login/verify-otp
POST /api/auth/2fa/disable        (sends alert email)
```

### Billing Routes

```
POST /api/subscriptions/checkout
POST /api/subscriptions/upgrade    (triggers invoice)
GET  /api/billing/invoices
POST /api/billing/send-invoice     (sends invoice email)
```

## Testing Email Delivery

### 1. Manual Testing in Development

```bash
# Terminal 1: Start backend
npm run dev

# Terminal 2: Test OTP email
curl -X POST http://localhost:3000/api/auth/2fa/setup \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"method": "EMAIL_OTP"}'
```

### 2. View Test Emails (Ethereal)

When using Ethereal:

1. Backend logs will include Ethereal URL
2. Or go to https://ethereal.email/messages
3. Your emails will appear in real-time

### 3. Check SendGrid Logs (Production)

1. Login to SendGrid dashboard
2. Go to Activity Feed → Mail Send
3. View delivery status and content

## Troubleshooting

### Email Not Sending

**Check 1: SMTP Configuration**

```typescript
// backend/src/services/email-service.ts
await emailService.transporter.verify();
```

**Check 2: Environment Variables**

```bash
# Verify in .env
echo $SMTP_HOST
echo $SMTP_USER
echo $EMAIL_FROM
```

**Check 3: Logs**

```bash
# View backend logs
tail -f logs/amr.log | grep -i email
```

### Authentication Failed

**Gmail:**

- Use 16-character app password (not regular password)
- Enable 2FA on Gmail account first

**SendGrid:**

- User must be "apikey" (exact string)
- Password must start with "SG."

**AWS SES:**

- Sender must be verified in AWS console
- May start in sandbox mode (limited recipients)

### Slow Email Delivery

**Optimize:**

1. Use async email sending (non-blocking)
2. Queue emails with Bull/BullMQ for high volume
3. Check SMTP server response time

## Security Best Practices

### 1. Never Log Passwords

```typescript
// ✗ BAD
logger.info("Email password:", smtpPassword);

// ✓ GOOD
logger.info("SMTP configured", { host: smtpHost });
```

### 2. Use Environment Variables

```bash
# ✓ GOOD - In .env
SMTP_PASSWORD="secret-key"

# ✗ BAD - Hardcoded
const password = "secret-key";
```

### 3. Validate Email Addresses

```typescript
// ✓ GOOD
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(email)) {
  throw new Error("Invalid email");
}
```

### 4. Rate Limit Email Sending

```typescript
// Prevent spam/abuse
const emailRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 emails per minute
});
```

## Frontend Integration

### Email Status Notifications

```tsx
// frontend/src/pages/TwoFactorSetup.tsx
const [otpSent, setOtpSent] = useState(false);

const handleSendOTP = async () => {
  try {
    const response = await axios.post(
      "/api/auth/login/request-otp",
      {},
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    setOtpSent(true);
    // Show message: "Check your email for OTP"
  } catch (error) {
    // Handle email send failure
  }
};
```

## Monitoring & Analytics

### Key Metrics to Track

1. **Delivery Rate** - % of emails successfully delivered
2. **Open Rate** - % of emails opened (if tracking enabled)
3. **Bounce Rate** - % of emails bounced
4. **Complaint Rate** - % marked as spam

### SendGrid Dashboard

```
Settings → Event Notification → Enable Webhook
Track: Bounce, Delivered, Open, Click
```

## Cost Estimates

| Provider | Free Tier | Cost                |
| -------- | --------- | ------------------- |
| SendGrid | 100/day   | $14.95/mo (100K/mo) |
| Mailgun  | 10K/mo    | $0.50 per 1K        |
| AWS SES  | 62K/mo    | $0.10 per 1K        |
| Gmail    | Unlimited | Free\*              |
| Ethereal | Unlimited | Free (test only)    |

\*Gmail: Limited to 500 emails/day, use App Passwords

## FAQ

**Q: Can I use multiple email providers?**
A: Yes, modify the `createTransporter()` function to support failover.

**Q: How are OTPs secured?**
A: OTPs are hashed with SHA-256 before storage, 6-digit format, 10-minute expiry.

**Q: What if email fails?**
A: 2FA can use backup codes instead. Invoice emails are retryable.

**Q: Can users customize email templates?**
A: Currently, templates are hardcoded. Consider adding a template editor in Settings for future versions.

**Q: How do I handle unsubscribe requests?**
A: Add unsubscribe link to all marketing emails per CAN-SPAM/GDPR compliance.

---

**Need Help?** Check backend logs: `npm run logs` or contact support.
