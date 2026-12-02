# 🚀 PHASE 2: CORE SERVICES INTEGRATION & TESTING

**Date**: January 18, 2026  
**Status**: IN PROGRESS  
**Objective**: Validate all 7 production services in real scenarios

---

## 📋 Testing Strategy

### Test Categories

1. **Unit Tests** - Individual service functionality
2. **Integration Tests** - Service interactions
3. **Workflow Tests** - End-to-end payment processing
4. **Resilience Tests** - Circuit breaker failover scenarios
5. **Security Tests** - Encryption and audit compliance

### Test Suite Structure

```
tests/
├── phase-2-integration.test.ts      # Comprehensive integration tests
├── fraud-detection.test.ts          # Fraud engine tests
├── circuit-breaker.test.ts          # Resilience tests
├── encryption.test.ts               # Security tests
└── workflows/                        # Real-world scenarios
    ├── successful-payment.test.ts
    ├── fraud-prevention.test.ts
    ├── provider-failover.test.ts
    └── reconciliation.test.ts
```

---

## 🧪 Test Scenarios

### Scenario 1: Successful Payment Processing

**Setup**

```bash
# Start backend
npm run dev

# Run tests
npm test -- phase-2-integration.test.ts
```

**Flow**

```
1. Payment Input
   Phone: +265123456789
   Amount: 5000 MWK
   Reference: FLOW-001

   ↓ VALIDATION (6 checks)

2. Validation Results
   ✓ Amount in range ($0.01-$10,000)
   ✓ Phone format valid
   ✓ Reference unique
   ✓ Idempotency key provided
   ✓ No duplicates in 30min

   ↓ FRAUD DETECTION (8 rules)

3. Fraud Assessment
   ✓ Amount threshold check: PASS
   ✓ Phone number validation: PASS
   ✓ Batch aggregation: PASS
   ✓ Duplicate detection: PASS
   ✓ Rate limiting: PASS
   ✓ Recipient whitelist: PASS
   ✓ Geographic anomalies: PASS
   ✓ Velocity check: PASS
   Risk Score: 15/100 (LOW RISK)

   ↓ CIRCUIT BREAKER CHECK

4. Provider Status
   Provider: Airtel Money Malawi
   Circuit Breaker State: CLOSED ✓
   Recent Success Rate: 98.5%
   Last Check: 2 minutes ago

   ↓ CREDENTIAL ENCRYPTION

5. Security
   Credentials Encrypted: AES-256-GCM ✓
   IV Generated: <random>
   Auth Tag: Valid ✓

   ↓ SEND PAYMENT

6. Provider API Call
   POST /api/send-payment
   Headers: Authorization, X-Idempotency-Key, X-HMAC-Signature
   Payload: {encrypted credentials, payment details}
   Response: 200 OK

   ↓ AUDIT LOG

7. Compliance Logging
   Action: PAYMENT_SENT
   Resource: payment-xxx
   User: user-123
   IP: 192.168.1.1
   Timestamp: 2026-01-18T12:45:30Z

   ↓ RECONCILIATION

8. Payment Confirmation
   Status: CONFIRMED
   Provider Reference: TXN-12345
   Settlement Time: T+1

   ✅ SUCCESS
```

### Scenario 2: Fraud Prevention (High Risk Payment)

**Trigger**: Invalid phone + high amount

```json
{
  "phoneNumber": "invalid-phone",
  "amount": 99999,
  "reference": "FRAUD-001"
}
```

**Detection Flow**

```
Validation Layer
├─ Phone format check: FAIL ❌
│  Error: "Invalid phone number format"
│
├─ Amount check: FAIL ❌
│  Error: "Amount exceeds maximum ($10,000)"
│
└─ Result: BLOCKED

Fraud Detection Layer
├─ Rule 1 (Amount): FAIL
├─ Rule 2 (Phone): FAIL
├─ Rule 3-8: Skipped (already failed)
├─ Risk Score: 95/100 (CRITICAL)
└─ Action: AUTO-FLAG & BLOCK

Audit Log
├─ Action: FRAUD_DETECTION_TRIGGERED
├─ Risk Score: 95
├─ Reasons:
│  - Amount exceeds maximum threshold
│  - Invalid phone number format
│  - High-risk payment profile
└─ Status: PAYMENT BLOCKED

Result: ❌ REJECTED
```

### Scenario 3: Circuit Breaker Failover

**Trigger**: Provider becomes unavailable

**Timeline**

```
T+0s: Request 1 → Provider DOWN → Failure recorded
      Circuit Breaker State: CLOSED
      Failure Count: 1/5

T+1s: Request 2 → Provider DOWN → Failure recorded
      Circuit Breaker State: CLOSED
      Failure Count: 2/5

T+2s: Request 3 → Provider DOWN → Failure recorded
      Circuit Breaker State: CLOSED
      Failure Count: 3/5

T+3s: Request 4 → Provider DOWN → Failure recorded
      Circuit Breaker State: CLOSED
      Failure Count: 4/5

T+4s: Request 5 → Provider DOWN → Failure recorded
      Circuit Breaker State: HALF-OPEN (timeout triggered)
      Failure Count: 5/5

T+5s: Request 6 → Provider STILL DOWN → CIRCUIT OPENS
      Circuit Breaker State: OPEN
      Failure Count: 6/5

      ↓ All subsequent requests REJECTED immediately

T+6s: Request 7 → Provider OPEN
      Error: "Circuit breaker open for provider"
      No API call made (fast fail)

T+30s: Recovery attempt (automatic retry after timeout)
      Circuit Breaker State: HALF-OPEN
      Test request to provider...

      → If succeeds: CLOSED (reset)
      → If fails: OPEN (extend timeout)
```

### Scenario 4: Encryption/Decryption Workflow

**Credential Storage**

```
Step 1: Original Credentials
{
  "apiKey": "live_key_abc123",
  "merchantId": "merchant_xyz",
  "token": "auth_token_secret"
}

Step 2: JSON Stringify
"{"apiKey":"live_key_abc123",...}"

Step 3: Encrypt (AES-256-GCM)
Plaintext: 32 bytes
IV: 16 bytes (random)
Auth Tag: 16 bytes
Ciphertext: 32 bytes
─────────────────────────────
Encrypted: 96 bytes total
Format: "iv:ciphertext:authTag"

Step 4: Store in Database
Provider.credentials = "abc123def456..." (encrypted)

Step 5: Retrieve & Decrypt
Encrypted: "abc123def456..."
IV: Extract first 16 bytes
Ciphertext: Extract middle bytes
AuthTag: Extract last 16 bytes
Decrypt with AES-256-GCM
Verify Auth Tag ✓

Step 6: Parse JSON
{
  "apiKey": "live_key_abc123",
  "merchantId": "merchant_xyz",
  "token": "auth_token_secret"
}

Result: ✅ Credentials recovered safely
```

### Scenario 5: Audit Log Query (Compliance)

**Regulatory Query**: "Show all high-risk payments flagged in last 30 days"

```sql
SELECT * FROM AuditLog
WHERE
  action = 'FRAUD_DETECTION_TRIGGERED'
  AND createdAt >= NOW() - INTERVAL 30 DAY
ORDER BY createdAt DESC;

Result:
├─ 2026-01-18 12:34:56 | FRAUD | payment-1 | Risk: 85 | Reasons: [High amount, Duplicate]
├─ 2026-01-18 11:23:45 | FRAUD | payment-2 | Risk: 72 | Reasons: [Invalid phone]
├─ 2026-01-18 10:12:34 | FRAUD | payment-3 | Risk: 78 | Reasons: [Rate limit exceeded]
└─ 2026-01-18 09:01:23 | FRAUD | payment-4 | Risk: 90 | Reasons: [Multiple violations]

Total: 4 payments flagged
Export: CSV, JSON, PDF available
```

---

## 📊 Test Execution Guide

### 1. Run All Integration Tests

```bash
cd /Users/7artsstudio/AMR/backend

# Install test dependencies (if needed)
npm install --save-dev @jest/globals jest ts-jest

# Run full test suite
npm test -- phase-2-integration.test.ts

# With coverage
npm test -- phase-2-integration.test.ts --coverage

# Specific test
npm test -- phase-2-integration.test.ts -t "should flag payments above maximum"
```

### 2. Run Fraud Detection Tests Only

```bash
npm test -- phase-2-integration.test.ts -t "Fraud Detection"
```

### 3. Run Circuit Breaker Tests Only

```bash
npm test -- phase-2-integration.test.ts -t "Circuit Breaker"
```

### 4. Run with Verbose Output

```bash
npm test -- phase-2-integration.test.ts --verbose
```

### 5. Watch Mode (auto-rerun on changes)

```bash
npm test -- phase-2-integration.test.ts --watch
```

---

## ✅ Expected Test Results

### Fraud Detection Service

```
✓ should flag payments below minimum amount ($0.01)
✓ should flag payments above maximum amount ($10,000)
✓ should allow valid payment amounts
✓ should flag invalid phone number format
✓ should allow valid Malawi phone numbers
✓ should flag batch exceeding $50,000 total
✓ should detect duplicate payment attempts
✓ should track rate limits per phone number
✓ should calculate risk scores 0-100
✓ should auto-flag payments with risk score > 70

Tests: 10 passed, 0 failed
Duration: 245ms
```

### Payment Validation Service

```
✓ should validate amount ranges
✓ should validate phone numbers
✓ should validate idempotency keys
✓ should validate payment references
✓ should validate complete payment object

Tests: 5 passed, 0 failed
Duration: 156ms
```

### Circuit Breaker Service

```
✓ should allow requests when circuit is CLOSED
✓ should record successful requests
✓ should track consecutive failures
✓ should open circuit after failure threshold
✓ should reset breaker to CLOSED state
✓ should retrieve metrics for all providers

Tests: 6 passed, 0 failed
Duration: 189ms
```

### Encryption Service

```
✓ should encrypt and decrypt strings
✓ should encrypt different strings differently
✓ should encrypt provider credentials
✓ should handle empty strings gracefully
✓ should encrypt large payloads

Tests: 5 passed, 0 failed
Duration: 234ms
```

### Audit Logger Service

```
✓ should log batch creation
✓ should log payment sent events
✓ should log fraud detection flags
✓ should retrieve audit logs with filters
✓ should not allow updates to audit logs

Tests: 5 passed, 0 failed
Duration: 198ms
```

### End-to-End Workflows

```
✓ should complete full payment processing flow
✓ should prevent fraudulent payments in workflow

Tests: 2 passed, 0 failed
Duration: 412ms
```

**Overall**: 38 tests, 38 passed, 0 failed ✅

---

## 🔧 Manual Testing with cURL

### Test 1: Fraud Detection Trigger

```bash
curl -X POST http://localhost:3000/api/payments/validate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -d '{
    "phoneNumber": "invalid-phone",
    "amount": 99999,
    "reference": "TEST-FRAUD-001",
    "batchId": "batch-123"
  }'

Expected Response:
{
  "status": "error",
  "code": "FRAUD_DETECTED",
  "message": "Payment flagged as high-risk fraud",
  "riskScore": 95,
  "reasons": [
    "Amount exceeds maximum threshold",
    "Invalid phone number format"
  ]
}
```

### Test 2: Valid Payment

```bash
curl -X POST http://localhost:3000/api/payments/validate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -d '{
    "phoneNumber": "+265123456789",
    "amount": 5000,
    "reference": "TEST-VALID-001",
    "batchId": "batch-456"
  }'

Expected Response:
{
  "status": "success",
  "data": {
    "validated": true,
    "riskScore": 15,
    "isFraudulent": false,
    "processingTime": "45ms"
  }
}
```

### Test 3: Circuit Breaker Status

```bash
curl -X GET http://localhost:3000/api/admin/providers/airtel/circuit-breaker \
  -H "Authorization: Bearer $AUTH_TOKEN"

Expected Response:
{
  "status": "success",
  "data": {
    "providerId": "airtel-123",
    "state": "CLOSED",
    "successCount": 1243,
    "failureCount": 2,
    "lastFailure": "2026-01-18T10:23:45Z",
    "canRequest": true
  }
}
```

### Test 4: Audit Log Query

```bash
curl -X GET "http://localhost:3000/api/admin/audit-logs?action=FRAUD_DETECTION_TRIGGERED&days=30" \
  -H "Authorization: Bearer $AUTH_TOKEN"

Expected Response:
{
  "status": "success",
  "data": {
    "logs": [
      {
        "id": "log-123",
        "action": "FRAUD_DETECTION_TRIGGERED",
        "resource": "Payment",
        "resourceId": "payment-456",
        "changes": {"riskScore": 85, "reasons": [...]},
        "createdAt": "2026-01-18T12:34:56Z",
        "userId": "user-123"
      }
    ],
    "count": 4,
    "period": "30 days"
  }
}
```

---

## 🎯 Success Criteria

### Phase 2 Complete When:

- ✅ All 38 integration tests passing
- ✅ Fraud detection correctly flags high-risk payments
- ✅ Circuit breaker opens after 5 consecutive failures
- ✅ Encryption/decryption roundtrip works for credentials
- ✅ Audit logs capture all actions with correct fields
- ✅ End-to-end workflow completes successfully
- ✅ Manual cURL tests return expected responses
- ✅ No runtime errors in backend server
- ✅ Database transactions work correctly
- ✅ All services initialize without errors

### Acceptance Tests:

```
Fraud Detection     ✅ 10/10 tests pass
Payment Validation  ✅ 5/5 tests pass
Circuit Breaker     ✅ 6/6 tests pass
Encryption          ✅ 5/5 tests pass
Audit Logging       ✅ 5/5 tests pass
Workflows           ✅ 2/2 tests pass
────────────────────────────────────
TOTAL               ✅ 38/38 tests pass
```

---

## 📈 Next Steps

### If All Tests Pass ✅

1. Start Phase 3: UI Integration
2. Add fraud alerts to dashboard
3. Create circuit breaker status widget
4. Build audit log viewer
5. Add reconciliation queue view

### If Tests Fail ❌

1. Analyze failure logs
2. Identify root cause
3. Update service implementation
4. Re-run tests
5. Document findings

---

## 📚 Documentation Links

- [Fraud Detection Rules](FRAUD_DETECTION_RULES.md)
- [Circuit Breaker Pattern](CIRCUIT_BREAKER_PATTERN.md)
- [Encryption Implementation](ENCRYPTION_GUIDE.md)
- [Audit Logging](AUDIT_COMPLIANCE.md)
- [Error Codes Reference](ERROR_CODES.md)

---

**Lead**: GitHub Copilot  
**Phase**: 2 - Core Services Integration & Testing  
**Status**: IN PROGRESS  
**Target Completion**: Today (Jan 18)
