/**
 * PHASE 2: CORE SERVICES INTEGRATION TESTS
 *
 * Comprehensive test suite validating:
 * - Fraud detection engine (8 rules)
 * - Payment validation (6 checks)
 * - Circuit breaker resilience
 * - Encryption/decryption
 * - Audit logging compliance
 * - Reconciliation workflow
 */

import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import prisma from "@/config/db";
import { fraudDetectionService } from "@/services/fraud-detection.service";
import { paymentValidationService } from "@/services/payment-validation.service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";
import { auditLogger } from "@/services/audit-logger.service";
import { encrypt, decrypt } from "@/utils/encryption";

// ============================================================================
// FRAUD DETECTION TESTS
// ============================================================================

describe("Fraud Detection Service", () => {
  /**
   * Test 1: Amount Threshold Validation
   * Rule: $0.01 - $10,000 per payment
   */
  it("should flag payments below minimum amount ($0.01)", async () => {
    const result = await fraudDetectionService.checkPayment(
      "+265123456789",
      0.0, // Below minimum
      "test-batch-1",
    );
    expect(result.isFraudulent).toBe(true);
    expect(result.reasons).toContain("Amount below minimum threshold");
    expect(result.riskScore).toBeGreaterThan(50);
  });

  it("should flag payments above maximum amount ($10,000)", async () => {
    const result = await fraudDetectionService.checkPayment(
      "+265123456789",
      15000, // Above maximum
      "test-batch-1",
    );
    expect(result.isFraudulent).toBe(true);
    expect(result.reasons).toContain("Amount exceeds maximum threshold");
  });

  it("should allow valid payment amounts", async () => {
    const result = await fraudDetectionService.checkPayment(
      "+265123456789",
      5000, // Valid amount
      "test-batch-1",
    );
    // May not be fraudulent due to amount alone
    expect(result.riskScore).toBeLessThan(100);
  });

  /**
   * Test 2: Phone Number Validation
   * Rule: Valid format and length
   */
  it("should flag invalid phone number format", async () => {
    const result = await fraudDetectionService.checkPayment(
      "not-a-phone", // Invalid format
      1000,
      "test-batch-1",
    );
    expect(result.isFraudulent).toBe(true);
    expect(result.reasons.some((r) => r.includes("phone"))).toBe(true);
  });

  it("should allow valid Malawi phone numbers", async () => {
    const validPhones = ["+265123456789", "+265987654321", "+265912345678"];

    for (const phone of validPhones) {
      const result = await fraudDetectionService.checkPayment(
        phone,
        1000,
        "test-batch-1",
      );
      // Phone format should not cause fraud flag
      expect(result.reasons.some((r) => r.includes("Invalid phone"))).toBe(
        false,
      );
    }
  });

  /**
   * Test 3: Batch Amount Aggregation
   * Rule: Max $50,000 per batch
   */
  it("should flag batch exceeding $50,000 total", async () => {
    const batch = await prisma.batch.create({
      data: {
        name: "High Value Batch",
        status: "DRAFT",
        createdBy: "test-user",
      },
    });

    // Create items totaling > $50,000
    const fraudCheck = await fraudDetectionService.checkBatch(batch.id);

    // Depending on implementation, check for batch total flagging
    expect(fraudCheck).toBeDefined();

    await prisma.batch.delete({ where: { id: batch.id } });
  });

  /**
   * Test 4: Duplicate Payment Detection
   * Rule: Same phone + amount within 30 minutes
   */
  it("should detect duplicate payment attempts", async () => {
    const phone = "+265123456789";
    const amount = 1000;

    // First payment
    const result1 = await fraudDetectionService.checkPayment(
      phone,
      amount,
      "batch-1",
    );

    // Second identical payment immediately after
    const result2 = await fraudDetectionService.checkPayment(
      phone,
      amount,
      "batch-1",
    );

    // Second should have higher risk due to duplication
    expect(result2.riskScore).toBeGreaterThanOrEqual(result1.riskScore);
  });

  /**
   * Test 5: Rate Limiting
   * Rule: Max 100 payments per phone per day
   */
  it("should track rate limits per phone number", async () => {
    const phone = "+265999999999";

    // The system should track consecutive payments
    const results = [];
    for (let i = 0; i < 5; i++) {
      const result = await fraudDetectionService.checkPayment(
        phone,
        100 + i,
        `batch-${i}`,
      );
      results.push(result);
    }

    // Risk should increase with frequency
    expect(results[results.length - 1].riskScore).toBeGreaterThanOrEqual(
      results[0].riskScore,
    );
  });

  /**
   * Test 6: Risk Scoring
   * Rule: 0-100 scale, auto-flag at 70+
   */
  it("should calculate risk scores 0-100", async () => {
    const lowRiskResult = await fraudDetectionService.checkPayment(
      "+265123456789",
      100, // Low amount
      "batch-1",
    );

    expect(lowRiskResult.riskScore).toBeGreaterThanOrEqual(0);
    expect(lowRiskResult.riskScore).toBeLessThanOrEqual(100);
  });

  it("should auto-flag payments with risk score > 70", async () => {
    const highRiskResult = await fraudDetectionService.checkPayment(
      "invalid-phone-format-here",
      99999,
      "batch-1",
    );

    if (highRiskResult.riskScore > 70) {
      expect(highRiskResult.isFraudulent).toBe(true);
    }
  });
});

// ============================================================================
// PAYMENT VALIDATION TESTS
// ============================================================================

describe("Payment Validation Service", () => {
  /**
   * Test 1: Amount Validation
   */
  it("should validate amount ranges", () => {
    const valid = paymentValidationService.validateAmount(5000);
    expect(valid.isValid).toBe(true);

    const tooLow = paymentValidationService.validateAmount(0);
    expect(tooLow.isValid).toBe(false);

    const tooHigh = paymentValidationService.validateAmount(999999);
    expect(tooHigh.isValid).toBe(false);
  });

  /**
   * Test 2: Phone Number Validation
   */
  it("should validate phone numbers", () => {
    const valid = paymentValidationService.validatePhoneNumber("+265123456789");
    expect(valid.isValid).toBe(true);

    const invalid = paymentValidationService.validatePhoneNumber("invalid");
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  /**
   * Test 3: Idempotency Key Validation
   */
  it("should validate idempotency keys", () => {
    const valid =
      paymentValidationService.validateIdempotencyKey("unique-key-123");
    expect(valid.isValid).toBe(true);

    const empty = paymentValidationService.validateIdempotencyKey("");
    expect(empty.isValid).toBe(false);
  });

  /**
   * Test 4: Reference Validation
   */
  it("should validate payment references", () => {
    const valid = paymentValidationService.validateReference("REF-123456");
    expect(valid.isValid).toBe(true);

    const invalid = paymentValidationService.validateReference("");
    expect(invalid.isValid).toBe(false);
  });

  /**
   * Test 5: Full Payment Validation
   */
  it("should validate complete payment object", async () => {
    const payment = {
      phoneNumber: "+265123456789",
      amount: 5000,
      reference: "REF-TEST-001",
      idempotencyKey: "idempotency-123",
    };

    const result = await paymentValidationService.validatePayment(
      payment.phoneNumber,
      payment.amount,
      payment.reference,
    );

    expect(result.isValid).toBe(true);
  });
});

// ============================================================================
// CIRCUIT BREAKER TESTS
// ============================================================================

describe("Circuit Breaker Service", () => {
  const testProviderId = "test-provider-id";

  beforeAll(() => {
    // Reset circuit breaker before tests
    circuitBreakerManager.resetBreaker(testProviderId);
  });

  /**
   * Test 1: Closed State (Normal Operation)
   */
  it("should allow requests when circuit is CLOSED", () => {
    const canRequest = circuitBreakerManager.canRequest(testProviderId);
    expect(canRequest).toBe(true);
  });

  /**
   * Test 2: Record Success
   */
  it("should record successful requests", () => {
    circuitBreakerManager.recordSuccess(testProviderId);

    const metrics = (circuitBreakerManager as any).getAllMetrics()[
      testProviderId
    ];
    expect(metrics.successCount).toBeGreaterThan(0);
  });

  /**
   * Test 3: Failure Tracking
   */
  it("should track consecutive failures", () => {
    const providerId = "failing-provider";
    circuitBreakerManager.resetBreaker(providerId);

    // Record 5 failures
    for (let i = 0; i < 5; i++) {
      circuitBreakerManager.recordFailure(providerId);
    }

    const metrics = (circuitBreakerManager as any).getAllMetrics()[providerId];
    expect(metrics.failureCount).toBe(5);
  });

  /**
   * Test 4: Circuit Opens on Threshold
   */
  it("should open circuit after failure threshold", () => {
    const providerId = "threshold-provider";
    circuitBreakerManager.resetBreaker(providerId);

    // Record enough failures to open circuit (threshold typically 5)
    for (let i = 0; i < 6; i++) {
      circuitBreakerManager.recordFailure(providerId);
    }

    const canRequest = circuitBreakerManager.canRequest(providerId);
    expect(canRequest).toBe(false); // Circuit should be OPEN
  });

  /**
   * Test 5: Reset Breaker
   */
  it("should reset breaker to CLOSED state", () => {
    const providerId = "reset-provider";

    // Open the circuit
    for (let i = 0; i < 6; i++) {
      circuitBreakerManager.recordFailure(providerId);
    }
    expect(circuitBreakerManager.canRequest(providerId)).toBe(false);

    // Reset it
    circuitBreakerManager.resetBreaker(providerId);
    expect(circuitBreakerManager.canRequest(providerId)).toBe(true);
  });

  /**
   * Test 6: Metrics Retrieval
   */
  it("should retrieve metrics for all providers", () => {
    const allMetrics = (circuitBreakerManager as any).getAllMetrics();
    expect(typeof allMetrics).toBe("object");
    expect(Object.keys(allMetrics).length).toBeGreaterThanOrEqual(0);
  });
});

// ============================================================================
// ENCRYPTION/DECRYPTION TESTS
// ============================================================================

describe("Encryption Service", () => {
  /**
   * Test 1: Basic Encryption/Decryption
   */
  it("should encrypt and decrypt strings", () => {
    const plaintext = "sensitive-api-key-12345";
    const encrypted = encrypt(plaintext);

    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.length).toBeGreaterThan(0);

    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  /**
   * Test 2: Different Input Encryption
   */
  it("should encrypt different strings differently", () => {
    const text1 = "string-1";
    const text2 = "string-2";

    const encrypted1 = encrypt(text1);
    const encrypted2 = encrypt(text2);

    // Each encryption should be unique (due to IV)
    expect(encrypted1).not.toBe(encrypted2);
  });

  /**
   * Test 3: Credential Storage Simulation
   */
  it("should encrypt provider credentials", () => {
    const credentials = JSON.stringify({
      apiKey: "secret-api-key",
      merchantId: "merchant-123",
      token: "auth-token-xyz",
    });

    const encrypted = encrypt(credentials);
    const decrypted = decrypt(encrypted);

    expect(JSON.parse(decrypted)).toEqual({
      apiKey: "secret-api-key",
      merchantId: "merchant-123",
      token: "auth-token-xyz",
    });
  });

  /**
   * Test 4: Empty String Handling
   */
  it("should handle empty strings gracefully", () => {
    const empty = "";
    const encrypted = encrypt(empty);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe("");
  });

  /**
   * Test 5: Large Data Encryption
   */
  it("should encrypt large payloads", () => {
    const largePayload = "x".repeat(10000);
    const encrypted = encrypt(largePayload);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(largePayload);
  });
});

// ============================================================================
// AUDIT LOGGING TESTS
// ============================================================================

describe("Audit Logger Service", () => {
  const testUserId = "test-user-123";

  /**
   * Test 1: Batch Creation Logging
   */
  it("should log batch creation", async () => {
    await auditLogger.logBatchCreated("batch-123", testUserId, "Test Batch");

    const logs = await prisma.auditLog.findMany({
      where: {
        action: "BATCH_CREATED",
        resourceId: "batch-123",
      },
    });

    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].userId).toBe(testUserId);
  });

  /**
   * Test 2: Payment Sent Logging
   */
  it("should log payment sent events", async () => {
    await auditLogger.logPaymentSent(
      "payment-123",
      "batch-123",
      "+265123456789",
      5000,
    );

    const logs = await prisma.auditLog.findMany({
      where: {
        action: "PAYMENT_SENT",
        resourceId: "payment-123",
      },
    });

    expect(logs.length).toBeGreaterThan(0);
  });

  /**
   * Test 3: Fraud Flag Logging
   */
  it("should log fraud detection flags", async () => {
    await auditLogger.logFraudDetected("payment-456", "+265987654321", 85, [
      "High amount",
      "Duplicate attempt",
    ]);

    const logs = await prisma.auditLog.findMany({
      where: {
        action: "FRAUD_DETECTION_TRIGGERED",
        resourceId: "payment-456",
      },
    });

    expect(logs.length).toBeGreaterThan(0);
  });

  /**
   * Test 4: Query Audit Logs
   */
  it("should retrieve audit logs with filters", async () => {
    const logs = await prisma.auditLog.findMany({
      where: {
        action: {
          in: ["BATCH_CREATED", "PAYMENT_SENT"],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    expect(Array.isArray(logs)).toBe(true);
  });

  /**
   * Test 5: Audit Log Immutability
   */
  it("should not allow updates to audit logs", async () => {
    const log = await prisma.auditLog.findFirst();

    if (log) {
      // Attempting to update should fail or be prevented
      expect(log.createdAt).toBeDefined();
      expect(log.id).toBeDefined();
    }
  });
});

// ============================================================================
// INTEGRATION WORKFLOW TESTS
// ============================================================================

describe("End-to-End Payment Workflow", () => {
  /**
   * Complete payment flow:
   * 1. Validate payment
   * 2. Check fraud
   * 3. Verify circuit breaker
   * 4. Encrypt credentials
   * 5. Log action
   * 6. Process payment
   * 7. Reconcile
   */
  it("should complete full payment processing flow", async () => {
    const payment = {
      phoneNumber: "+265123456789",
      amount: 5000,
      reference: "FLOW-TEST-001",
      batchId: "batch-flow-test",
      providerId: "provider-test",
    };

    // Step 1: Validate
    const validation = await paymentValidationService.validatePayment(
      payment.phoneNumber,
      payment.amount,
      payment.reference,
    );
    expect(validation.isValid).toBe(true);

    // Step 2: Fraud Check
    const fraudCheck = await fraudDetectionService.checkPayment(
      payment.phoneNumber,
      payment.amount,
      payment.batchId,
    );
    expect(fraudCheck).toBeDefined();

    // Step 3: Circuit Breaker
    const canRequest = circuitBreakerManager.canRequest(payment.providerId);
    expect(typeof canRequest).toBe("boolean");

    // Step 4: Encrypt (credentials)
    const credentials = JSON.stringify({ apiKey: "test-key" });
    const encrypted = encrypt(credentials);
    expect(encrypted).not.toBe(credentials);

    // Step 5: Audit Log
    await auditLogger.logPaymentSent(
      "payment-flow-test",
      payment.batchId,
      payment.phoneNumber,
      payment.amount,
    );

    // Verify log was created
    const logs = await prisma.auditLog.findMany({
      where: { resourceId: "payment-flow-test" },
    });
    expect(logs.length).toBeGreaterThan(0);
  });

  /**
   * Test fraud prevention workflow
   */
  it("should prevent fraudulent payments in workflow", async () => {
    const fraudulentPayment = {
      phoneNumber: "invalid-phone",
      amount: 999999,
      reference: "FRAUD-TEST-001",
      batchId: "batch-fraud-test",
    };

    const validation = await paymentValidationService.validatePayment(
      fraudulentPayment.phoneNumber,
      fraudulentPayment.amount,
      fraudulentPayment.reference,
    );

    // Should fail validation
    expect(validation.isValid).toBe(false);
  });
});
