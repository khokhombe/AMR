# CODEBASE ASSESSMENT: SMS FALLBACK SYSTEM READINESS

**Date:** January 19, 2026  
**Assessment:** Ready to implement Week 1 SMS Fallback System

---

## 1. CURRENT STATE SUMMARY

### ✅ Foundation Ready

Your codebase is well-structured and **ready to add SMS fallback system**. Here's what you have:

### Database Schema (Prisma)

```
✅ Payment model with:
  - id, batchId, batchItemId (linked to batch items)
  - phoneNumber, amount, status (PENDING, SENT, CONFIRMED, FAILED, RECONCILED)
  - transactionId (stores provider's transaction ID)
  - providerId (for multi-provider support)
  - sentAt, processedAt, confirmedAt (timestamps)
  - providerResponse (Json field for storing full responses)
  - errorCode, errorMessage (for failures)
  - lastStatusCheckAt (for polling)

✅ BatchItem model with:
  - id, batchId, phoneNumber, amount, reference, status
  - Unique constraint on (batchId, reference)

✅ Batch model with:
  - id, name, status (DRAFT, UPLOADED, PROCESSING, COMPLETED, FAILED, CANCELLED)
  - totalCount, successCount, failureCount
  - totalAmount, processedAmount
  - providerId (for multi-provider batches)
  - startedAt, completedAt, processedAt
  - createdAt, updatedAt

✅ Provider model with:
  - id, type (AIRTEL_MONEY, TNM_MPAMBA, BANK_AGGREGATOR, USSD_GATEWAY)
  - credentials (Json, encrypted)
  - webhookSecret, webhookUrl
  - rateLimit config
  - healthStatus, lastHealthCheck

✅ Webhook infrastructure already exists:
  - webhooks/provider/:providerId/payment-status endpoint
  - HMAC signature verification
  - Provider health monitoring
```

### Current Payment Flow

```
1. User uploads CSV → batch created in DRAFT
2. User clicks "Process Batch" → batch moves to PROCESSING
3. For each BatchItem:
   - Validate phone & amount
   - Check fraud score
   - Call airtelGatewayService.sendPayment()
   - Create Payment record
   - Update BatchItem status to "SENT"
   - Queue for reconciliation

4. Payment confirmation happens via:
   - Manual confirmation endpoint (you call this)
   - Or webhook from provider (not yet implemented)
```

### Airtel Gateway Service

```typescript
// Current implementation:
- Mock responses (80% success rate)
- Returns: { success, transactionId, status, message }
- No actual API integration yet
- Placeholder for real API in production
```

### Configuration

```
✅ Config structure ready:
  - AIRTEL_API_URL
  - AIRTEL_API_KEY
  - AIRTEL_MERCHANT_ID
  - USE_MOCK_PROVIDERS (for dev mode)
  - JWT_SECRET, DATABASE_URL, etc.
```

### Notification Infrastructure

```
✅ NotificationService exists:
  - Email sending (SMTP configured)
  - Multi-channel support (IN_APP, EMAIL, SMS)
  - User preferences
  - Notification records in DB

⚠️  SMS not yet implemented in NotificationService
```

### Webhook System

```
✅ Already exists:
  - Route: /api/webhooks/provider/:providerId/payment-status
  - HMAC signature verification
  - Webhook secret management (encrypted)
  - Integration with reconciliation
```

---

## 2. WHAT'S MISSING FOR SMS FALLBACK

### ❌ Not Yet Implemented

```
1. SMSParserService
   - Parse Airtel confirmation SMS
   - Parse TNM Mpamba SMS
   - Extract: reference, amount, status, timestamp

2. SMSGatewayService
   - Africa's Talking integration
   - Send SMS to recipients
   - Receive incoming SMS webhooks
   - Queue for reliable delivery

3. SMS Log Table (Prisma)
   - Track all SMS (sent & received)
   - Link to payments

4. SMS Webhook Endpoint
   - /api/webhooks/sms/incoming
   - Parse incoming SMS from Africa's Talking
   - Update payment status
   - Trigger notifications

5. Configuration
   - AFRICAS_TALKING_API_KEY
   - AFRICAS_TALKING_USERNAME
   - AFRICAS_TALKING_PHONE_NUMBER (Airtel short code)
```

---

## 3. PROPOSED WEEK 1 IMPLEMENTATION PLAN

### A. Database Changes

**Add SMSLog table:**

```prisma
model SMSLog {
  id              String   @id @default(cuid())
  direction       String   // "INCOMING" | "OUTGOING"
  provider        String   // "AIRTEL", "MPAMBA", etc.
  fromNumber      String   // Sender (for incoming)
  toNumber        String   // Recipient (for outgoing)
  message         String
  messageId       String?  // SMS gateway message ID (for tracking)
  status          String   // "SENT", "DELIVERED", "FAILED", "PARSED"
  parsed          Boolean  @default(false)
  parsedData      Json?    // Parsed SMS content

  // Link to payment
  paymentId       String?
  payment         Payment? @relation(fields: [paymentId], references: [id], onDelete: SetNull)

  // Error tracking
  errorMessage    String?
  errorCode       String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([paymentId])
  @@index([messageId])
  @@index([status])
  @@index([createdAt])
  @@index([direction])
}

// Update Payment model to link to SMSLog
model Payment {
  // ... existing fields ...
  smsLogId        String?
  smsLog          SMSLog?  @relation(fields: [smsLogId], references: [id], onDelete: SetNull)
}
```

### B. Service Implementation

**Create 3 new files:**

1. **sms-parser.service.ts**
   - Parse Airtel SMS: "Amount K1,000 sent to +265888123456. Ref: ATL-xxx"
   - Parse TNM Mpamba SMS: Similar format
   - Extract: reference, amount, status, timestamp
   - Return: ParsedSMS object

2. **sms-gateway.service.ts**
   - Integrate with Africa's Talking API
   - Send SMS to recipients with custom message
   - Receive webhook from Africa's Talking
   - Handle delivery status tracking
   - Retry logic for failed SMS

3. **sms.controller.ts**
   - Endpoint: POST /api/webhooks/sms/incoming
   - Receives webhook from Africa's Talking
   - Parses message
   - Finds matching payment
   - Updates payment status
   - Triggers notifications

### C. Configuration

**Add to .env:**

```
AFRICAS_TALKING_API_KEY=your_api_key
AFRICAS_TALKING_USERNAME=your_username
AFRICAS_TALKING_PHONE_NUMBER=+265888123456  # Airtel short code
USE_SMS_FALLBACK=true  # Enable/disable SMS fallback
```

### D. Modifications to Existing Files

**payment.service.ts:**

- Add SMS fallback option when Airtel API fails
- Queue SMS instead of calling API directly
- Track SMS log ID in Payment record

**notification.service.ts:**

- Implement SMS channel
- Send SMS notifications via Africa's Talking
- (Can be done Week 2)

**webhook-routes.ts:**

- Add route for incoming SMS from Africa's Talking
- Verify webhook signature (if Africa's Talking provides one)

---

## 4. DUAL SUPPORT STRATEGY (My Recommendation)

**Option B (Recommended): Dual API + SMS Support**

```typescript
// Week 1-3: Keep both systems
// When processing payment:
if (useApiIfAvailable && airtelApiAvailable()) {
  // Call Airtel API
  await sendViaAPI();
} else {
  // Fall back to SMS
  await sendViaSMS();
}

// Week 4+: Switch based on what works
// Airtel API access takes 2-3 months
// By then, SMS system is proven
// Then gradually migrate to API for high-volume customers
```

**Benefits:**

- ✅ No rework when Airtel API is ready
- ✅ SMS fallback always available
- ✅ Can test both simultaneously
- ✅ Choose best option per batch
- ✅ Differentiator: "Hybrid approach works when others fail"

---

## 5. INTEGRATION POINTS NEEDED

### Africa's Talking Account Setup (You need to do)

```
1. Create account at africasTalking.com
2. Generate API key
3. Set up SMS webhook URL
4. Test sending/receiving SMS
5. Get production credentials

Cost: ~K2,000-5,000/month depending on volume
But: You can test with 50 free credits first
```

### Airtel Payment Bridge (Africa's Talking feature)

```
✅ Africa's Talking has built-in "Airtel Money Bridge"
   - Send SMS → automatically converted to payment
   - Recipient gets payment notification
   - Confirmation SMS sent back

Steps:
1. Configure in Africa's Talking dashboard
2. Set up SMS format: "PAY AMT=1000 MSISDN=265888123456"
3. Africa's Talking converts to Airtel API call
4. Airtel processes payment
5. Confirmation SMS sent back to your number
6. Webhook posts to your endpoint
```

---

## 6. TESTING STRATEGY

### Week 1 Testing Plan

**Unit Tests:**

```
✅ SMSParserService tests
   - Parse valid Airtel SMS → extract fields correctly
   - Parse valid Mpamba SMS
   - Handle malformed SMS → return null
   - Extract different timestamp formats
   - Handle different number formats

✅ SMSGatewayService tests
   - Create SMSLog record
   - Call Africa's Talking API
   - Handle API errors
   - Verify message content
```

**Integration Tests:**

```
✅ Full SMS flow
   - User submits batch
   - System sends SMS via Africa's Talking
   - SMS received in real phone (test number)
   - Provider processes payment
   - Confirmation SMS sent back
   - Webhook received
   - Payment status updated to CONFIRMED
   - Batch status updated
```

**Testing Environment:**

```
Development:
- Use Africa's Talking sandbox/test credentials
- Test with real phone numbers (your personal Airtel number)
- Mock payment processing (don't charge real money)

Production:
- Real Africa's Talking credentials
- Real Airtel short code
- Real payment processing
```

---

## 7. FILES TO CREATE/MODIFY

### New Files (5 files)

```
/backend/src/
├── modules/
│   └── sms/                    # NEW FOLDER
│       ├── sms-parser.service.ts         # NEW
│       ├── sms-gateway.service.ts        # NEW
│       ├── sms.controller.ts             # NEW
│       ├── sms.types.ts                  # NEW
│       └── __tests__/
│           ├── sms-parser.test.ts        # NEW
│           └── sms-gateway.test.ts       # NEW
```

### Modified Files (3 files)

```
/backend/
├── prisma/
│   └── schema.prisma                     # MODIFY: Add SMSLog model

/backend/src/
├── services/
│   └── payment-service.ts                # MODIFY: Add SMS fallback logic

├── routes/
│   └── webhooks-routes.ts                # MODIFY: Add SMS webhook endpoint
```

### Configuration

```
/backend/
├── .env.example                          # Update with SMS config vars
```

---

## 8. ESTIMATED EFFORT

| Task                     | Effort        | Time       |
| ------------------------ | ------------- | ---------- |
| Database schema (SMSLog) | 30 min        | Today      |
| SMSParserService         | 2 hours       | Today      |
| SMSGatewayService        | 3 hours       | Tomorrow   |
| SMS Controller           | 1 hour        | Tomorrow   |
| Integration tests        | 3 hours       | Day 3      |
| Documentation            | 1 hour        | Day 3      |
| Testing with real Airtel | 2 hours       | Day 4      |
| **TOTAL**                | **~12 hours** | **4 days** |

**Ready to start?**

---

## 9. NEXT STEPS

**Before I start building:**

1. **Confirm Africa's Talking account**
   - Do you have credentials ready?
   - Can receive webhooks?

2. **Test number ready**
   - Your personal Airtel Malawi number for testing?

3. **Dual support preference**
   - Confirm: Keep Airtel API + add SMS fallback? (Option B)

4. **Week 1 priority**
   - Want to start immediately?
   - Or setup infrastructure first (database, config)?

**My recommendation:** Start TODAY with:

- Day 1: Database schema + SMSParserService
- Day 2: SMSGatewayService + Controller
- Day 3: Full integration tests
- Day 4: Test with real Airtel number

This puts SMS fallback in production by end of Week 1. ✅

---

## DECISION POINTS

### 1. **SMS Format**

```
Simple: "K1,000 sent to 0888123456"
Complex: "Your payment of MWK 1,000.00 to John Doe (0888123456)
          was successful. Ref: TXN-123-ABC. Thank you!"

Decision: Keep it simple for parsing reliability
```

### 2. **Retry Strategy**

```
Option A: Queue SMS in background, retry 3x if failed
Option B: Send SMS immediately, fail batch if SMS fails
Option C: Send SMS async, don't wait for confirmation

Decision: Option A (queue + retry) = reliable
```

### 3. **Provider Support**

```
Phase 1: Airtel Money only (via SMS)
Phase 2: TNM Mpamba (add parser for their SMS format)
Phase 3: M-Pesa, MTN, others

Decision: Start with Airtel only, abstract for multi-provider
```

### 4. **Authentication**

```
SMS from Airtel comes from number "19099" or similar
How to verify it's really Airtel?
- Check sender ID (check Africa's Talking logs)
- Check message format matches expected pattern
- Timestamp must be recent (within 5 minutes of sending)

Decision: Combination of above + manual verification initially
```

---

**Ready to implement? Let me know and I'll start building! 🚀**
