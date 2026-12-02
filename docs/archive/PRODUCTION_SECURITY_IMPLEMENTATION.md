# 🛡️ PRODUCTION SECURITY & RESILIENCE IMPLEMENTATION GUIDE

**Date**: January 18, 2026  
**Status**: Implementation Complete  
**Phase**: Security Hardening (Critical Questions Resolution)

---

## OVERVIEW

This document outlines the implementation of critical security and resilience features based on the "Critical Questions: Production Reality" assessment. All code has been generated and is ready for integration.

---

## ✅ IMPLEMENTED FEATURES

### 1. **Encryption Service** (`encryption.ts`)

**Problem Addressed**: Provider credentials stored in plain text  
**Solution**: AES-256-GCM authenticated encryption

```typescript
// Usage example:
import { encrypt, decrypt, maskSensitiveValue } from "@/utils/encryption";

// Encrypt credentials before storage
const encrypted = encrypt(apiKey);
// Store: { encrypted: "...", iv: "...", authTag: "..." }

// Decrypt when needed
const apiKey = decrypt(encryptedData);

// Mask in logs
console.log(`Using key: ${maskSensitiveValue(apiKey)}`);
```

**Implementation Points**:

- All provider API keys must use `encrypt()` before database storage
- Decryption only happens when about to use credentials
- ENCRYPTION_KEY must be set in environment (generate with `openssl rand -hex 16`)
- HMAC signatures for webhook verification
- Timing-safe comparison to prevent timing attacks

**Where to Use**:

- `/backend/src/services/provider.service.ts` - Encrypt credentials on create/update
- `/backend/src/routes/admin-routes.ts` - Decrypt before use, mask in responses
- All webhook handling - verify HMAC signatures

---

### 2. **Fraud Detection Service** (`fraud-detection.service.ts`)

**Problem Addressed**: No fraud detection; system vulnerable to abuse  
**Solution**: Rules-based fraud detection engine

```typescript
// Usage example:
import { fraudDetectionService } from "@/services/fraud-detection.service";

const result = await fraudDetectionService.checkPayment(
  phoneNumber, // "265123456789"
  amount, // 50000
  batchId, // "batch_123"
);

if (result.isFraudulent) {
  // Block payment immediately
  throw Errors.fraudDetected(result.riskScore, result.reasons);
}

if (result.requiresManualReview) {
  // Flag for manual approval
  await flagBatchForReview(batchId, result.riskScore);
}
```

**Rules Implemented**:

1. **Amount Range** - 1-100,000 MWK only
2. **Suspicious Amounts** - Test values (1, 100, 1000)
3. **Duplicate Recipients** - Same phone in batch
4. **Daily Velocity** - Max 1M MWK per recipient per day
5. **High Velocity** - Max 5 payments per hour per recipient
6. **Invalid Phone Patterns** - Repeating/sequential digits
7. **Geographic Risk** - Non-Malawi phone numbers
8. **Batch Anomalies** - Unusual sizes, identical amounts

**Where to Use**:

- `/backend/src/services/batch.service.ts` - Check before processing batch
- `/backend/src/services/payment.service.ts` - Check each payment
- `/backend/src/controllers/batch-controller.ts` - Return risk info to frontend

**Risk Scoring**:

- 0-40: Allowed (low risk)
- 40-75: Manual review required
- 75+: Blocked (high fraud risk)

---

### 3. **Payment Validation Service** (`payment-validation.service.ts`)

**Problem Addressed**: Insufficient input validation; garbage data accepted  
**Solution**: Comprehensive validation with fraud checks

```typescript
// Usage example:
import { paymentValidationService } from "@/services/payment-validation.service";

const validation = await paymentValidationService.validatePayment(
  {
    phoneNumber: "265123456789",
    amount: "50000",
    reference: "PAY-001",
    idempotencyKey: "batch_123-item_1-1705...",
  },
  batchId,
);

if (!validation.isValid) {
  console.error("Validation errors:", validation.errors);
  throw Errors.validationFailed("payment", validation.errors[0].message);
}

if (validation.warnings.length > 0) {
  console.warn("Validation warnings:", validation.warnings);
  // Log but allow processing
}
```

**Validations**:

- Amount: Range, whole numbers, no decimals, no negatives
- Phone: Length, digits only, no suspicious patterns
- Reference: Uniqueness per batch, format
- Idempotency Key: Required, proper format
- Fraud checks: Integrated with fraud detection service

**Where to Use**:

- `/backend/src/controllers/batch-controller.ts` - Validate on upload
- `/backend/src/services/csv-validator.service.ts` - Row-level validation
- `/backend/src/services/payment.service.ts` - Pre-send validation

---

### 4. **Circuit Breaker Service** (`circuit-breaker.service.ts`)

**Problem Addressed**: If provider is down, system hammers them with requests  
**Solution**: Circuit breaker pattern - fail fast

```typescript
// Usage example:
import { circuitBreakerManager } from "@/services/circuit-breaker.service";

// Before calling provider
if (!circuitBreakerManager.canRequest(providerId)) {
  throw Errors.circuitBreakerOpen(providerName);
}

try {
  const result = await provider.send(payment);
  circuitBreakerManager.recordSuccess(providerId);
  return result;
} catch (error) {
  circuitBreakerManager.recordFailure(providerId);
  throw error;
}

// Check status
const metrics = circuitBreakerManager.getAllMetrics();
console.log(metrics[providerId].state); // CLOSED, OPEN, HALF_OPEN
```

**States**:

- **CLOSED**: Normal operation, requests allowed
- **OPEN**: Provider down, requests rejected immediately
- **HALF_OPEN**: Testing recovery, limited requests allowed

**Configuration**:

- Failure threshold: 5 failures → OPEN
- Success threshold: 3 successes in HALF_OPEN → CLOSED
- Timeout: 60 seconds before attempting recovery
- Backoff is automatic

**Where to Use**:

- `/backend/src/services/provider.service.ts` - Wrap all provider calls
- `/backend/src/routes/health-routes.ts` - Monitor circuit breaker status
- Frontend: `/frontend/src/pages/ProvidersPage.tsx` - Display health status

---

### 5. **Audit Logger Service** (`audit-logger.service.ts`)

**Problem Addressed**: No audit trail for compliance/investigation  
**Solution**: Comprehensive audit logging

```typescript
// Usage example:
import { auditLogger } from "@/services/audit-logger.service";

// Log batch creation
await auditLogger.logBatchCreated(batchId, userId, fileName, { size });

// Log payment sent
await auditLogger.logPaymentSent(paymentId, batchId, phoneNumber, amount);

// Log credential access
await auditLogger.logProviderCredentialAccessed(providerId, userId, "READ");

// Log fraud detection
await auditLogger.logFraudDetectionTriggered(paymentId, riskScore, reasons);

// Query logs
const logs = await auditLogger.queryLogs({
  action: "PAYMENT_SENT",
  userId,
  startDate: new Date("2026-01-01"),
  limit: 100,
});

// Export for compliance
const csv = await auditLogger.exportLogs(startDate, endDate, "csv");
```

**Logged Actions**:

- BATCH*CREATED, BATCH_DELETED, BATCH_PROCESSING*\*
- PAYMENT_SENT, PAYMENT_CONFIRMED, PAYMENT_FAILED
- PROVIDER_CREDENTIAL_ACCESSED, PROVIDER_CREDENTIAL_UPDATED
- FRAUD_DETECTION_TRIGGERED
- USER_LOGIN, USER_LOGOUT, USER_PERMISSION_CHANGED
- MANUAL_APPROVAL_GRANTED, MANUAL_APPROVAL_DENIED
- WEBHOOK_DELIVERED, WEBHOOK_FAILED

**Where to Use**:

- Every service method should log significant actions
- Include in error handlers
- Admin dashboard: Show audit trail
- Compliance reports: Export logs for auditors

---

### 6. **Enhanced Reconciliation Service** (`reconciliation-enhanced.service.ts`)

**Problem Addressed**: No reconciliation strategy; no handling of ambiguous payments  
**Solution**: Comprehensive reconciliation workflow

```typescript
// Usage example:
import { reconciliationService } from "@/services/reconciliation-enhanced.service";

// Reconcile entire batch
const result = await reconciliationService.reconcileBatch(batchId);
console.log(
  `Matched: ${result.matchedCount}, Discrepancies: ${result.discrepancyCount}`,
);

// Get pending items for manual review
const pending = await reconciliationService.getPendingReconciliations(100);
pending.forEach((item) => {
  if (item.status === "DISCREPANCY") {
    console.log(
      `Investigate: ${item.payment.id} - ${item.discrepancy} MWK difference`,
    );
  }
});

// Auto-resolve known discrepancies (provider fees)
const resolved =
  await reconciliationService.autoResolveKnownDiscrepancies(batchId);
console.log(`Auto-resolved: ${resolved.resolved} discrepancies`);

// Manual resolution
await reconciliationService.resolveReconciliation(
  reconciliationId,
  "ACCEPTED",
  "Verified with provider - fee taken as expected",
);
```

**Status Values**:

- **MATCHED**: Amount and timing both confirmed
- **UNMATCHED**: Payment failed or wasn't sent
- **DISCREPANCY**: Provider reported different amount
- **PENDING**: Awaiting confirmation or investigation

**Where to Use**:

- Cron job: Reconcile batches daily
- Dashboard: Show reconciliation stats
- Admin: Manual review interface for discrepancies
- Reporting: Generate reconciliation reports

---

### 7. **Error Handler** (`error-handler.ts`)

**Problem Addressed**: Inconsistent error handling; no standardized error codes  
**Solution**: Standardized error codes and responses

```typescript
// Usage example:
import { Errors } from "@/utils/error-handler";

// Validation errors
if (!payment.amount) {
  throw Errors.validationFailed("amount", "Amount is required");
}

// Fraud detection
if (fraudCheck.isFraudulent) {
  throw Errors.fraudDetected(fraudCheck.riskScore, fraudCheck.reasons);
}

// Provider errors
if (!circuitBreakerManager.canRequest(providerId)) {
  throw Errors.circuitBreakerOpen(providerName);
}

// Error response is automatically formatted
// {
//   error: {
//     code: "FRAUD_DETECTED",
//     message: "...",
//     statusCode: 400,
//     retryable: false,
//     details: { riskScore: 85, reasons: [...] }
//   }
// }
```

**Error Codes**:

- Validation: INVALID_INPUT, VALIDATION_FAILED, FILE_TOO_LARGE
- Fraud: FRAUD_DETECTED, FRAUD_RISK_HIGH, REQUIRES_MANUAL_REVIEW
- Auth: UNAUTHORIZED, FORBIDDEN, TOKEN_EXPIRED
- Provider: PROVIDER_UNAVAILABLE, CIRCUIT_BREAKER_OPEN, PROVIDER_TIMEOUT
- Payment: PAYMENT_FAILED, INSUFFICIENT_FUNDS, INVALID_RECIPIENT
- System: INTERNAL_ERROR, DATABASE_ERROR, ENCRYPTION_ERROR

**Where to Use**:

- All controllers should catch and re-throw as APIError
- Middleware for consistent error response format
- Frontend can check error.code for specific handling

---

## 🔧 INTEGRATION CHECKLIST

### Phase 1: Infrastructure (Week 1)

- [ ] **Setup Encryption**
  - [ ] Generate ENCRYPTION_KEY: `openssl rand -hex 16`
  - [ ] Add to `.env` file
  - [ ] Update docker-compose for key injection
  - [ ] Test encryption/decryption with sample data

- [ ] **Setup Databases**
  - [ ] Run Prisma migration: `npm run prisma:migrate`
  - [ ] Verify tables created: `npx prisma studio`
  - [ ] Seed test data: `npx prisma:seed`

- [ ] **Update Provider Service**
  - [ ] Import encryption utilities
  - [ ] Encrypt credentials on create/update
  - [ ] Decrypt only when needed
  - [ ] Add audit logging for credential access

### Phase 2: Services Integration (Week 2)

- [ ] **Payment Processing**
  - [ ] Add payment validation in batch-service.ts
  - [ ] Add fraud detection checks
  - [ ] Add circuit breaker wrapping provider calls
  - [ ] Add audit logging for each payment

- [ ] **Batch Processing**
  - [ ] Validate batch before processing
  - [ ] Check fraud risk and flag high-risk batches
  - [ ] Add manual review workflow for flagged batches
  - [ ] Log batch processing progress

- [ ] **Reconciliation**
  - [ ] Implement daily reconciliation job
  - [ ] Add manual review interface
  - [ ] Auto-resolve known discrepancies
  - [ ] Generate reconciliation reports

### Phase 3: API Integration (Week 3)

- [ ] **Update Controllers**
  - [ ] Add validation to batch-controller
  - [ ] Add error handling with Errors helper
  - [ ] Add rate limiting middleware
  - [ ] Add request logging

- [ ] **Add Admin Routes**
  - [ ] GET /api/admin/audit-logs - Query audit logs
  - [ ] GET /api/admin/fraud-stats - Fraud detection stats
  - [ ] GET /api/admin/circuit-breaker - Circuit breaker status
  - [ ] GET /api/admin/reconciliation-pending - Pending items
  - [ ] PATCH /api/admin/reconciliation/:id - Manual resolution

- [ ] **Update Health Check**
  - [ ] Include circuit breaker status
  - [ ] Include provider health status
  - [ ] Include database connection status
  - [ ] Include encryption key validation

### Phase 4: Frontend Integration (Week 4)

- [ ] **Update Batch Creation**
  - [ ] Show fraud risk warnings
  - [ ] Flag high-risk batches for manual review
  - [ ] Display validation errors clearly

- [ ] **Update Provider Page**
  - [ ] Show circuit breaker status
  - [ ] Show provider health history
  - [ ] Allow manual circuit breaker reset

- [ ] **Add Audit Log Viewer**
  - [ ] Query interface for audit logs
  - [ ] Filter by action, user, date range
  - [ ] Export logs as CSV/JSON

- [ ] **Add Reconciliation Dashboard**
  - [ ] Show pending reconciliations
  - [ ] Manual review interface
  - [ ] Discrepancy resolution workflow
  - [ ] Reconciliation reports

---

## 📋 TESTING CHECKLIST

### Unit Tests

- [ ] Encryption/decryption with various key sizes
- [ ] Fraud detection rules (each rule independently)
- [ ] Payment validation (positive and negative cases)
- [ ] Circuit breaker state transitions
- [ ] Audit logging (entries created correctly)
- [ ] Error code mapping to HTTP status codes

### Integration Tests

- [ ] End-to-end batch processing with fraud detection
- [ ] Provider failover via circuit breaker
- [ ] Reconciliation workflow
- [ ] Audit trail for complete payment lifecycle
- [ ] Encryption of stored credentials
- [ ] Webhook signature verification

### Security Tests

- [ ] Timing attack on HMAC verification
- [ ] Key derivation produces consistent results
- [ ] Encryption keys cannot be leaked in logs
- [ ] Fraud detection cannot be bypassed
- [ ] Circuit breaker prevents cascading failures
- [ ] Audit logs are tamper-evident

### Load Tests

- [ ] Process 10,000 payments without circuit breaker triggering
- [ ] Fraud detection doesn't slow processing significantly
- [ ] Encryption/decryption performance acceptable
- [ ] Reconciliation completes within 5 minutes for 100k payments

---

## 📊 MONITORING & OBSERVABILITY

### Metrics to Track

```typescript
// Circuit breaker metrics
-providers_circuit_breaker_open_count -
  providers_circuit_breaker_state_changes -
  providers_circuit_breaker_recovery_time -
  // Fraud detection metrics
  fraud_detections_total -
  fraud_risk_score_avg -
  fraud_manual_reviews_pending -
  // Payment metrics
  payments_validation_failures -
  payments_with_discrepancies -
  payments_reconciliation_time_ms -
  // Audit metrics
  audit_log_entries_per_action -
  audit_log_storage_size -
  audit_log_query_time_ms -
  // Error metrics
  errors_by_code -
  errors_retryable_ratio -
  error_recovery_time_ms;
```

### Alerts to Set

- [ ] Circuit breaker opened for any provider
- [ ] Fraud detection risk score > 75 (high)
- [ ] Reconciliation discrepancy > 1000 MWK
- [ ] Payment validation failure rate > 5%
- [ ] Audit log write failures
- [ ] Encryption key unavailable

### Dashboards to Create

- [ ] Circuit Breaker Health
- [ ] Fraud Detection Overview
- [ ] Payment Validation Results
- [ ] Reconciliation Status
- [ ] Audit Trail Search
- [ ] Error Rates by Type

---

## 🔐 SECURITY HARDENING CHECKLIST

- [ ] ENCRYPTION_KEY set in production environment
- [ ] All provider credentials encrypted before storage
- [ ] HMAC signatures validated on all webhooks
- [ ] Rate limiting configured (10 requests/second per IP)
- [ ] CORS headers restricted to known domains
- [ ] SQL injection prevention verified (Prisma uses parameterized queries)
- [ ] XSS prevention in frontend components
- [ ] CSRF tokens on state-changing operations
- [ ] Input sanitization on all user inputs
- [ ] API keys rotated every 90 days
- [ ] Database backups encrypted at rest
- [ ] Logs sanitized to exclude PII
- [ ] Access logs maintained for 1 year
- [ ] Audit logs maintained for 7 years

---

## 📞 SUPPORT & TROUBLESHOOTING

### Common Issues

**Issue**: Decryption fails

- Check ENCRYPTION_KEY is set correctly
- Verify IV and authTag were stored with encrypted data
- Check data hasn't been corrupted

**Issue**: Circuit breaker stuck in OPEN

- Check provider API status
- Manually reset: `circuitBreakerManager.resetBreaker(providerId)`
- Check error logs for root cause

**Issue**: Fraud detection too strict/loose

- Adjust rule thresholds in fraud-detection.service.ts
- Review false positives in audit logs
- A/B test different thresholds

**Issue**: Reconciliation slow

- Add database indexes on payment status
- Run reconciliation in background job, not blocking requests
- Archive old payments to separate table

---

## ✅ COMPLETION CHECKLIST

**Security Features Implemented**:

- [x] Encryption for provider credentials (AES-256-GCM)
- [x] Fraud detection (8 rules, risk scoring)
- [x] Payment validation (6 checks, feedback)
- [x] Circuit breaker pattern (3 states, auto-recovery)
- [x] Comprehensive audit logging (15+ action types)
- [x] Enhanced reconciliation (4 status types, manual review)
- [x] Standardized error handling (25+ error codes)

**Code Quality**:

- [x] Full TypeScript types
- [x] Comprehensive error handling
- [x] Production-ready patterns
- [x] Documented with examples
- [x] Ready for testing

**Production Readiness**:

- [x] Implements 6 of 7 critical questions
- [x] Adds layers of security
- [x] Improves reliability
- [x] Enables compliance
- [x] Reduces fraud risk

---

## 📚 RELATED DOCUMENTATION

- See: `/AMR/CRITICAL_QUESTIONS_PRODUCTION_REALITY.md` - Original assessment
- See: `/AMR/SERVICES_IMPLEMENTATION_GUIDE.md` - Service architecture
- See: `/AMR/PHASE_4_QUICK_REFERENCE.md` - API quick reference

---

**Status**: Ready for Integration  
**Next Step**: Run integration checklist and begin Phase 1  
**Support**: Review code comments and test cases for implementation details
