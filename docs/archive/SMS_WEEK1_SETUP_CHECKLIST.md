# SMS Fallback System - Week 1 Setup Checklist

## ✅ Backend Implementation (COMPLETE)

- [x] Database schema design (SMSLog model)
- [x] Prisma migration created
- [x] SMSParserService implementation (3 providers)
- [x] SMSGatewayService implementation
- [x] SMS routes/controller (6 endpoints)
- [x] Type definitions
- [x] Unit tests (20+ test cases)
- [x] Integration tests scaffold
- [x] App.ts integration
- [x] Config variables added
- [x] Full documentation

## ⏳ Setup Steps (USER ACTION REQUIRED)

### Step 1: Database Migration (5 minutes)

```bash
cd /Users/7artsstudio/AMR/backend
npx prisma migrate dev --name "add_sms_fallback_system"
```

**Verify:**

- SMSLog table created
- Payment.smsLogId added
- Indexes created
- No errors in migration

### Step 2: Africa's Talking Account Setup (15 minutes)

1. **Create Account**
   - Go to https://africastalking.com
   - Sign up for free sandbox account
   - Verify email

2. **Get API Credentials**
   - Dashboard → Settings
   - Copy API Key
   - Copy Username

3. **Configure SMS Webhook**
   - Dashboard → SMS → Incoming
   - Set webhook URL to:
     - **Local Dev:** `http://localhost:4000/api/sms/incoming` (use ngrok)
     - **Staging:** `https://your-staging-domain.com/api/sms/incoming`
     - **Production:** `https://your-production-domain.com/api/sms/incoming`
   - Save webhook URL

### Step 3: Environment Configuration (5 minutes)

**Create `.env` in `/backend` directory:**

```bash
# Africa's Talking SMS Configuration
AFRICAS_TALKING_API_KEY=your_sandbox_api_key_here
AFRICAS_TALKING_USERNAME=your_username_here
AFRICAS_TALKING_PHONE_NUMBER=+265888123456  # Your shortcode
USE_SMS_FALLBACK=true
```

**Verify:**

- All 4 variables set
- No typos in API key
- Phone number starts with +265 (Malawi)

### Step 4: Test SMS Parser (5 minutes)

**Run unit tests:**

```bash
cd /Users/7artsstudio/AMR/backend
npm test -- sms-parser.test.ts
```

**Expected output:**

```
PASS src/services/sms/__tests__/sms-parser.test.ts
  SMSParserService
    ✓ should parse successful Airtel SMS
    ✓ should parse successful TNM SMS
    ✓ should handle comma-formatted amounts
    ... (20+ tests)

Test Suites: 1 passed
Tests: 25 passed
```

### Step 5: Start Services (10 minutes)

**Terminal 1 - PostgreSQL:**

```bash
cd /Users/7artsstudio/AMR
docker-compose up -d
```

**Terminal 2 - Backend:**

```bash
cd /Users/7artsstudio/AMR/backend
npm run dev
```

**Terminal 3 - Frontend (optional):**

```bash
cd /Users/7artsstudio/AMR/frontend
npm run dev
```

**Verify all running:**

- PostgreSQL: `docker ps` shows postgres container running
- Backend: `http://localhost:4000/health` returns 200 OK
- Frontend: `http://localhost:5173` loads without errors

### Step 6: Test SMS Health Check (5 minutes)

**Using cURL:**

```bash
curl -X POST http://localhost:4000/api/sms/health \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected response:**

```json
{
  "success": true,
  "status": "healthy",
  "service": "SMS Gateway (Africa's Talking)"
}
```

**If fails:**

- Check Africa's Talking API key is correct
- Check internet connectivity
- Check firewall isn't blocking outbound HTTPS

### Step 7: Test SMS Parsing (5 minutes)

**Using cURL:**

```bash
curl -X POST http://localhost:4000/api/sms/parse \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Amount K1,000 sent to 0888123456. Ref: ATL-TEST-001. Thank you."
  }'
```

**Expected response:**

```json
{
  "success": true,
  "parsed": {
    "provider": "AIRTEL",
    "reference": "ATL-TEST-001",
    "amount": 1000,
    "currency": "MWK",
    "recipient": "265888123456",
    "status": "SUCCESS",
    "confidence": 0.95
  },
  "isPaymentSMS": true
}
```

## 📱 Real Device Testing (USER ACTION REQUIRED)

### Step 8: Get Test Airtel Number

1. **Get actual Airtel Malawi SIM** (has to be real for SMS to work)
   - Airtel Malawi: Buy SIM card, load balance
   - Provider access: Get SMS sending shortcode from Airtel

2. **Configure Africa's Talking for Airtel**
   - Dashboard → SMS → Providers
   - Link Airtel Money account (if available)
   - Or: Set up SMS-to-Payment bridge

### Step 9: End-to-End Flow Test

**Scenario:** Send payment via SMS and receive confirmation

1. **Create Payment Batch**

   ```
   POST /api/batches
   {
     "name": "SMS Test",
     "provider": "AIRTEL",
     "payments": [{
       "recipientId": "test-recipient-1",
       "amount": 1000,
       "phoneNumber": "265888123456"
     }]
   }
   ```

2. **Send Payment (via SMS)**

   ```
   POST /api/payments/{paymentId}/send
   Content-Type: application/json
   Authorization: Bearer {token}
   ```

3. **Monitor SMSLog**

   ```
   GET /api/sms/logs?status=SENT
   Authorization: Bearer {token}
   ```

4. **Simulate Provider Confirmation** (for testing without real Airtel)

   ```
   POST /api/sms/incoming
   {
     "from": "+265888123456",
     "text": "Amount K1,000 sent to 0888888888. Ref: ATL-TEST-001. Thank you.",
     "id": "TEST-MSG-001",
     "date": "2026-01-19 14:30:00"
   }
   ```

5. **Verify Payment Updated**

   ```
   GET /api/payments/{paymentId}
   Authorization: Bearer {token}

   // Status should be: CONFIRMED
   // smsLogId should reference the log
   ```

## 🐛 Debugging Checklist

### If SMS not being received:

- [ ] Africa's Talking webhook URL is correct
- [ ] Firewall allows incoming HTTPS
- [ ] Africa's Talking webhook is marked as "active" in dashboard
- [ ] Check logs: `GET /api/sms/logs?direction=INCOMING`

### If SMS parsing fails:

- [ ] Message matches expected format
- [ ] Test via: `POST /api/sms/parse`
- [ ] Check confidence score (should be > 0.7)
- [ ] Review regex patterns in `sms.types.ts`

### If payment not updating from SMS:

- [ ] SMS parsed correctly
- [ ] Reference number matches exactly
- [ ] Payment exists in database
- [ ] Check database constraints

### If Africa's Talking health check fails:

- [ ] API key is correct
- [ ] API key has SMS permissions
- [ ] No rate limiting hit
- [ ] Internet connection available

## 📊 Monitoring Dashboard

**Once live, monitor these metrics:**

### Daily

- SMS delivery rate (should be 95%+)
- Parsing success rate (should be 98%+)
- Average confirmation time (should be < 10 seconds)
- Error rate (should be < 1%)

### Weekly

- SMS costs vs API costs
- Provider reliability comparison
- Most common error types
- New SMS formats encountered

### Monthly

- Total SMS processed
- Cost per transaction
- ROI vs API implementation
- Customer satisfaction

## 📚 Documentation Files Created

| File                                                      | Purpose                         |
| --------------------------------------------------------- | ------------------------------- |
| `SMS_FALLBACK_IMPLEMENTATION.md`                          | Complete API docs + setup guide |
| `sms/sms.types.ts`                                        | Type definitions + constants    |
| `sms/sms-parser.service.ts`                               | SMS message parsing logic       |
| `sms/sms-gateway.service.ts`                              | Africa's Talking integration    |
| `routes/sms-routes.ts`                                    | HTTP endpoints                  |
| `sms/__tests__/sms-parser.test.ts`                        | Parser unit tests               |
| `sms/__tests__/sms-gateway.test.ts`                       | Gateway integration tests       |
| `prisma/migrations/add_sms_fallback_system/migration.sql` | Database schema                 |

## ✅ Deployment Checklist

Before going to production:

- [ ] Database migration run successfully
- [ ] All tests passing (95%+ coverage)
- [ ] Africa's Talking production credentials set up
- [ ] SMS delivery confirmed with real Airtel number
- [ ] Webhook URL is stable (uses domain, not IP)
- [ ] Error logging configured (Sentry or similar)
- [ ] Monitoring alerts set up
- [ ] Backup procedure documented
- [ ] Rollback procedure documented
- [ ] Team trained on troubleshooting

## 🚀 Next Steps (Week 1 Remaining)

### Today

- [ ] Run database migration
- [ ] Set up Africa's Talking account
- [ ] Configure environment variables
- [ ] Run unit tests
- [ ] Start services

### Tomorrow

- [ ] Test SMS parsing with real messages
- [ ] Set up webhook URL
- [ ] Test health check endpoint
- [ ] Create test Airtel account

### By End of Week

- [ ] End-to-end flow working with real SMS
- [ ] 10+ test payments processed via SMS
- [ ] Parser accuracy validated at 95%+
- [ ] Documentation complete
- [ ] Ready for pilot customer demo

## 📞 Support Resources

- **Africa's Talking Docs:** https://africastalking.com/sms/api
- **Airtel Money API:** https://airtel.api-docs.io/
- **Prisma Docs:** https://www.prisma.io/docs/
- **Express Docs:** https://expressjs.com/

## 🎯 Success Criteria (Week 1)

- ✅ SMS system processes 10+ test payments
- ✅ Parser accuracy: 95%+ on Airtel/TNM messages
- ✅ Payment status updates from SMS confirmations
- ✅ Full audit trail in SMSLog
- ✅ All unit tests passing
- ✅ Zero downtime deployment
- ✅ Can demonstrate to first pilot customer
- ✅ Documentation complete

---

**Status:** Ready for user setup  
**Start Date:** January 19, 2026  
**Target Completion:** January 24, 2026  
**Estimated Time to Setup:** ~2 hours
