# SMS Fallback System - Developer Quick Reference

## 🚀 Quick Start (5 minutes)

### Setup

```bash
# 1. Run database migration
cd backend
npx prisma migrate dev --name "add_sms_fallback_system"

# 2. Set environment variables in .env
AFRICAS_TALKING_API_KEY=your_key
AFRICAS_TALKING_USERNAME=your_username
AFRICAS_TALKING_PHONE_NUMBER=+265888123456
USE_SMS_FALLBACK=true

# 3. Start backend
npm run dev

# 4. Test
npm test -- sms-parser.test.ts
```

### Verify Installation

```bash
# Health check
curl -X POST http://localhost:4000/api/sms/health \
  -H "Authorization: Bearer YOUR_TOKEN"

# Test parsing
curl -X POST http://localhost:4000/api/sms/parse \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Amount K1,000 sent to 0888123456. Ref: ATL-001"}'
```

---

## 📁 File Structure

```
backend/src/
├── services/sms/
│   ├── sms.types.ts              ← Types & constants
│   ├── sms-parser.service.ts      ← Parse SMS messages
│   ├── sms-gateway.service.ts     ← Africa's Talking integration
│   ├── index.ts                   ← Exports
│   └── __tests__/
│       ├── sms-parser.test.ts
│       └── sms-gateway.test.ts
│
├── routes/
│   └── sms-routes.ts              ← HTTP endpoints
│
├── app.ts                         ← SMS routes mounted here
└── config/
    └── index.ts                   ← SMS config variables

prisma/
├── schema.prisma                  ← SMSLog model added
└── migrations/
    └── add_sms_fallback_system/
        └── migration.sql
```

---

## 🔌 API Endpoints (Quick Reference)

### Send SMS

```
POST /api/sms/send
Authorization: Bearer {token}

{
  "toNumber": "265888123456",
  "message": "Your message here",
  "paymentId": "payment-uuid" (optional)
}
```

### Receive SMS (Webhook - No Auth)

```
POST /api/sms/incoming
{
  "from": "+265888123456",
  "text": "Amount K1,000...",
  "id": "msg-id",
  "date": "2026-01-19 14:30:00"
}
```

### Get SMS Logs

```
GET /api/sms/logs?page=1&limit=50
Authorization: Bearer {token}
```

### Parse Test SMS (Admin)

```
POST /api/sms/parse
Authorization: Bearer {token}

{
  "message": "Amount K1,000 sent to 0888123456. Ref: ATL-001"
}
```

### Health Check

```
POST /api/sms/health
Authorization: Bearer {token}
```

---

## 🧠 Core Classes

### SMSParserService

```typescript
import { SMSParserService } from "@/services/sms";

const parser = new SMSParserService();

// Parse any SMS
const result = parser.parse(smsMessage);
// {
//   provider: 'AIRTEL',
//   reference: 'ATL-001',
//   amount: 1000,
//   recipient: '265888123456',
//   status: 'SUCCESS',
//   confidence: 0.95
// }

// Test if likely payment SMS
const isPayment = parser.isLikelyPaymentSMS(message); // boolean

// Extract specific fields
const ref = parser.extractReference(message); // 'ATL-001'
const amount = parser.extractAmount(message); // 1000
const phone = parser.normalizePhoneNumber("0888"); // '265888123456'
```

### SMSGatewayService

```typescript
import { SMSGatewayService } from "@/services/sms";

const gateway = new SMSGatewayService();

// Send SMS
const result = await gateway.sendSMS({
  toNumber: "265888123456",
  message: "Your payment...",
  paymentId: "uuid",
});
// { success: true, messageId: 'ATK123', status: 'SENT' }

// Handle incoming SMS (webhook)
await gateway.handleIncomingSMS({
  from: "+265888123456",
  text: "Amount K1,000...",
  date: "2026-01-19 14:30:00",
});

// Check health
const health = await gateway.healthCheck();
// { status: 'healthy' }
```

---

## 💾 Database

### SMSLog Table

```sql
-- View all SMS logs
SELECT * FROM "SMSLog" ORDER BY "createdAt" DESC LIMIT 10;

-- View failed SMS
SELECT * FROM "SMSLog" WHERE status = 'FAILED';

-- View unparsed SMS
SELECT * FROM "SMSLog" WHERE parsed = false;

-- View SMS for specific payment
SELECT * FROM "SMSLog" WHERE "paymentId" = 'payment-uuid';

-- View SMS by provider
SELECT * FROM "SMSLog" WHERE provider = 'AIRTEL';

-- Count SMS by status
SELECT status, COUNT(*) FROM "SMSLog" GROUP BY status;
```

---

## 🧪 Testing

### Run Tests

```bash
# All SMS tests
npm test -- sms

# Parser tests only
npm test -- sms-parser.test.ts

# Gateway tests only
npm test -- sms-gateway.test.ts

# Specific test
npm test -- sms-parser.test.ts -t "should parse successful Airtel SMS"

# With coverage
npm test -- sms --coverage
```

### Test SMS Locally

```bash
# 1. Use curl to test endpoint
curl -X POST http://localhost:4000/api/sms/parse \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Amount K1,000 sent to 0888123456. Ref: ATL-TEST-001"
  }'

# 2. Check database
SELECT * FROM "SMSLog" WHERE message LIKE '%ATL-TEST-001%';

# 3. View payment update
SELECT id, status, "smsLogId" FROM "Payment" WHERE id = 'payment-uuid';
```

---

## 🐛 Debugging

### Issue: SMS not parsing

```typescript
// Test the parser directly
const sms = "Amount K1,000 sent to 0888123456. Ref: ATL-001";
const result = parser.parse(sms);

if (!result) {
  console.log("Parser returned null");
  // Check if SMS matches expected format
  console.log("Is likely payment SMS:", parser.isLikelyPaymentSMS(sms));

  // Try extracting parts
  console.log("Reference:", parser.extractReference(sms));
  console.log("Amount:", parser.extractAmount(sms));
}
```

### Issue: Payment not updating

```sql
-- Check SMS was received
SELECT * FROM "SMSLog" WHERE "paymentId" = 'payment-uuid';

-- Check payment status
SELECT id, status, "smsLogId" FROM "Payment" WHERE id = 'payment-uuid';

-- Check for errors
SELECT * FROM "SMSLog" WHERE status = 'FAILED' OR "errorMessage" IS NOT NULL;
```

### Issue: Africa's Talking connection

```bash
# Test health endpoint
curl -X POST http://localhost:4000/api/sms/health \
  -H "Authorization: Bearer YOUR_TOKEN"

# Check environment variables
echo $AFRICAS_TALKING_API_KEY
echo $AFRICAS_TALKING_USERNAME

# Check logs
tail -f logs/error.log | grep SMS
```

---

## 🔐 Security Notes

1. **Webhook Authentication**
   - Incoming SMS webhook has NO authentication (Africa's Talking webhooks don't support it)
   - Verify by checking Africa's Talking message ID
   - Log all incoming SMS for audit

2. **Phone Number Handling**
   - All phone numbers normalized to +265XXXXXXXXX format
   - No personally identifiable info logged beyond phone (encrypted at rest)
   - Comply with GDPR by logging access to phone numbers

3. **API Key Management**
   - Never commit .env file to git
   - Rotate Africa's Talking API key quarterly
   - Use different keys for dev/staging/prod

4. **SMS Content**
   - SMS messages are logged in plaintext (can contain amounts)
   - Implement field-level encryption if required by compliance

---

## 📊 Monitoring

### Key Metrics to Track

```sql
-- SMS delivery rate
SELECT
  status,
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM "SMSLog" WHERE direction = 'OUTGOING'), 2) as percentage
FROM "SMSLog"
WHERE direction = 'OUTGOING'
GROUP BY status;

-- Average parsing success rate
SELECT
  COUNT(CASE WHEN parsed = true THEN 1 END) * 100.0 / COUNT(*) as success_rate
FROM "SMSLog"
WHERE direction = 'INCOMING';

-- SMS by provider
SELECT provider, COUNT(*) FROM "SMSLog" WHERE direction = 'INCOMING' GROUP BY provider;

-- SMS sent per day
SELECT DATE("createdAt"), COUNT(*) FROM "SMSLog" WHERE direction = 'OUTGOING' GROUP BY DATE("createdAt");
```

---

## 🔄 Integration Points

### 1. With Payment Service

```typescript
// In payment-service.ts
import { SMSGatewayService } from "@/services/sms";

class PaymentService {
  async processPayment(paymentId: string) {
    // ... existing code ...

    // Send SMS if API fails
    if (!apiResult.success && config.useSMSFallback) {
      const smsResult = await smsGateway.sendSMS({
        toNumber: payment.phoneNumber,
        message: `Payment of ${payment.amount} initiated`,
        paymentId,
      });
    }
  }
}
```

### 2. With Webhook Handler

```typescript
// In webhook-routes.ts
app.post("/api/sms/incoming", async (req, res) => {
  const { from, text, date, id } = req.body;

  const result = await smsGateway.handleIncomingSMS({
    from,
    text,
    date,
    id,
  });

  // handleIncomingSMS automatically:
  // 1. Parses SMS
  // 2. Finds matching payment
  // 3. Updates payment status
  // 4. Logs in SMSLog
  // 5. Triggers reconciliation
});
```

---

## 🚢 Deployment

### Pre-Deployment Checklist

- [ ] Database migration run: `npx prisma migrate deploy`
- [ ] All tests passing: `npm test`
- [ ] Environment variables set in production
- [ ] Africa's Talking webhook URL updated to production domain
- [ ] Monitoring/alerting configured
- [ ] Rollback plan documented

### Rollback

If SMS causes issues:

```bash
# Disable SMS fallback
USE_SMS_FALLBACK=false

# Or revert to previous code
git revert <commit-hash>

# Or restore database
npx prisma migrate resolve --rolled-back "add_sms_fallback_system"
```

---

## 📚 Related Documentation

- **Full Implementation Guide:** [SMS_FALLBACK_IMPLEMENTATION.md](SMS_FALLBACK_IMPLEMENTATION.md)
- **Setup Checklist:** [SMS_WEEK1_SETUP_CHECKLIST.md](SMS_WEEK1_SETUP_CHECKLIST.md)
- **Complete Summary:** [SMS_WEEK1_COMPLETE.md](SMS_WEEK1_COMPLETE.md)
- **Provider Docs:** https://africastalking.com/sms/api

---

**Last Updated:** January 19, 2026  
**Version:** 1.0.0  
**Status:** Production Ready ✅
