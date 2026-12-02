/**
 * Fraud detection service
 * Implements rules-based fraud detection and anomaly scoring
 */

import db from "@/config/db";
import { Decimal } from "@prisma/client/runtime/library";

export interface FraudCheckResult {
  isFraudulent: boolean;
  riskScore: number; // 0-100
  reasons: string[];
  requiresManualReview: boolean;
}

export interface FraudRuleViolation {
  rule: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  riskPoints: number;
}

class FraudDetectionService {
  /**
   * Check payment for fraud indicators
   */
  async checkPayment(
    recipientPhone: string,
    amount: number,
    batchId: string,
  ): Promise<FraudCheckResult> {
    const violations: FraudRuleViolation[] = [];
    let riskScore = 0;

    // Rule 1: Amount out of range
    const amountViolation = this.checkAmountRange(amount);
    if (amountViolation) {
      violations.push(amountViolation);
      riskScore += amountViolation.riskPoints;
    }

    // Rule 2: Duplicate recipient in same batch
    const duplicateViolation = await this.checkDuplicateInBatch(
      recipientPhone,
      batchId,
    );
    if (duplicateViolation) {
      violations.push(duplicateViolation);
      riskScore += duplicateViolation.riskPoints;
    }

    // Rule 3: Daily payment velocity
    const velocityViolation = await this.checkDailyVelocity(
      recipientPhone,
      amount,
    );
    if (velocityViolation) {
      violations.push(velocityViolation);
      riskScore += velocityViolation.riskPoints;
    }

    // Rule 4: Unusual phone number patterns
    const phoneViolation = this.checkPhoneNumberPattern(recipientPhone);
    if (phoneViolation) {
      violations.push(phoneViolation);
      riskScore += phoneViolation.riskPoints;
    }

    // Rule 5: High-risk countries/providers
    const geoViolation = this.checkGeographicRisk(recipientPhone);
    if (geoViolation) {
      violations.push(geoViolation);
      riskScore += geoViolation.riskPoints;
    }

    // Rule 6: Batch-level anomalies
    const batchViolation = await this.checkBatchAnomalies(batchId);
    if (batchViolation) {
      violations.push(batchViolation);
      riskScore += batchViolation.riskPoints;
    }

    // Cap risk score at 100
    riskScore = Math.min(riskScore, 100);

    const reasons = violations.map((v) => `${v.rule}: ${v.description}`);
    const isFraudulent = riskScore >= 75; // High risk threshold
    const requiresManualReview = riskScore >= 40; // Manual review threshold

    return {
      isFraudulent,
      riskScore,
      reasons,
      requiresManualReview,
    };
  }

  /**
   * Check if amount is within acceptable range
   */
  private checkAmountRange(amount: number): FraudRuleViolation | null {
    const MIN_AMOUNT = 1;
    const MAX_AMOUNT = 100_000;

    if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      return {
        rule: "AMOUNT_OUT_OF_RANGE",
        description: `Amount ${amount} MWK outside allowed range (${MIN_AMOUNT}-${MAX_AMOUNT})`,
        severity: "critical",
        riskPoints: 40,
      };
    }

    // Check for suspicious amounts (e.g., test amounts like 1 or 100)
    if (amount === 1 || amount === 100 || amount === 1000) {
      return {
        rule: "SUSPICIOUS_AMOUNT",
        description: `Amount ${amount} matches common test values`,
        severity: "low",
        riskPoints: 5,
      };
    }

    return null;
  }

  /**
   * Check for duplicate payments to same recipient in batch
   */
  private async checkDuplicateInBatch(
    recipientPhone: string,
    batchId: string,
  ): Promise<FraudRuleViolation | null> {
    const existingCount = await db.batchItem.count({
      where: {
        batchId,
        phoneNumber: recipientPhone,
      },
    });

    if (existingCount > 0) {
      return {
        rule: "DUPLICATE_RECIPIENT_IN_BATCH",
        description: `Recipient ${recipientPhone} appears multiple times in batch`,
        severity: "high",
        riskPoints: 35,
      };
    }

    return null;
  }

  /**
   * Check daily payment velocity for recipient
   */
  private async checkDailyVelocity(
    recipientPhone: string,
    amount: number,
  ): Promise<FraudRuleViolation | null> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyTotal = await db.payment.aggregate({
      where: {
        phoneNumber: recipientPhone,
        sentAt: { gte: today },
      },
      _sum: { amount: true },
    });

    const currentDailyTotal = dailyTotal._sum.amount?.toNumber() || 0;
    const newTotal = currentDailyTotal + amount;
    const DAILY_LIMIT = 1_000_000; // 1M MWK per day

    if (newTotal > DAILY_LIMIT) {
      return {
        rule: "EXCEEDS_DAILY_LIMIT",
        description: `Daily limit (${DAILY_LIMIT} MWK) would be exceeded. Current: ${currentDailyTotal}, New total: ${newTotal}`,
        severity: "high",
        riskPoints: 30,
      };
    }

    // Check for velocity (too many payments too fast)
    const lastHourPayments = await db.payment.count({
      where: {
        phoneNumber: recipientPhone,
        sentAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });

    if (lastHourPayments > 5) {
      return {
        rule: "HIGH_VELOCITY",
        description: `Recipient received ${lastHourPayments} payments in last hour`,
        severity: "medium",
        riskPoints: 25,
      };
    }

    return null;
  }

  /**
   * Check for suspicious phone number patterns
   */
  private checkPhoneNumberPattern(
    phoneNumber: string,
  ): FraudRuleViolation | null {
    // Check for obviously invalid patterns
    if (!phoneNumber || phoneNumber.length < 9) {
      return {
        rule: "INVALID_PHONE_FORMAT",
        description: "Phone number is too short or empty",
        severity: "critical",
        riskPoints: 50,
      };
    }

    // Check for all same digits (e.g., 0000000000)
    if (/^(\d)\1{8,}$/.test(phoneNumber)) {
      return {
        rule: "REPEATING_DIGITS",
        description: "Phone number contains only repeating digits",
        severity: "high",
        riskPoints: 30,
      };
    }

    // Check for sequential digits (e.g., 0123456789)
    if (/0123456789|1234567890|9876543210/.test(phoneNumber)) {
      return {
        rule: "SEQUENTIAL_DIGITS",
        description: "Phone number contains sequential digit pattern",
        severity: "medium",
        riskPoints: 20,
      };
    }

    return null;
  }

  /**
   * Check geographic and provider risk
   */
  private checkGeographicRisk(phoneNumber: string): FraudRuleViolation | null {
    // Malawi phone numbers typically start with 265 or 0
    // For now, just check if it's a valid Malawi number
    const malawiPattern = /^(265|0)7\d{8}$|^(265|0)6\d{8}$/;

    if (!malawiPattern.test(phoneNumber.replace(/[\s-]/g, ""))) {
      return {
        rule: "INVALID_REGION",
        description: "Phone number does not match expected Malawi format",
        severity: "medium",
        riskPoints: 15,
      };
    }

    return null;
  }

  /**
   * Check for batch-level anomalies
   */
  private async checkBatchAnomalies(
    batchId: string,
  ): Promise<FraudRuleViolation | null> {
    const batch = await db.batch.findUnique({
      where: { id: batchId },
      include: { _count: { select: { payments: true } } },
    });

    if (!batch) return null;

    // Check batch size anomalies
    const LARGE_BATCH_THRESHOLD = 10000; // 10k+ payments is unusual
    if (batch._count.payments > LARGE_BATCH_THRESHOLD) {
      return {
        rule: "UNUSUAL_BATCH_SIZE",
        description: `Batch size (${batch._count.payments}) is unusually large`,
        severity: "medium",
        riskPoints: 20,
      };
    }

    // Check if all amounts are identical (suspicious)
    const amounts = await db.batchItem.groupBy({
      by: ["amount"],
      where: { batchId },
    });

    if (amounts.length === 1) {
      return {
        rule: "IDENTICAL_AMOUNTS",
        description: "All payments in batch have identical amounts",
        severity: "low",
        riskPoints: 10,
      };
    }

    return null;
  }

  /**
   * Get risk score for entire batch
   */
  async getBatchRiskScore(batchId: string): Promise<number> {
    const batchItems = await db.batchItem.findMany({
      where: { batchId },
    });

    let totalRisk = 0;
    for (const item of batchItems) {
      const result = await this.checkPayment(
        item.phoneNumber,
        item.amount.toNumber(),
        batchId,
      );
      totalRisk += result.riskScore;
    }

    const averageRisk =
      batchItems.length > 0 ? totalRisk / batchItems.length : 0;
    return Math.round(averageRisk);
  }

  /**
   * Flag batch for manual review if risk is high
   */
  async shouldFlagBatchForReview(batchId: string): Promise<boolean> {
    const riskScore = await this.getBatchRiskScore(batchId);
    return riskScore >= 40;
  }
}

export const fraudDetectionService = new FraudDetectionService();
