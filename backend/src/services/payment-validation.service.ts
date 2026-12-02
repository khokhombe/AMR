/**
 * Enhanced payment validation service
 * Implements strict validation per critical questions document
 */

import db from "@/config/db";
import { fraudDetectionService } from "./fraud-detection.service";

export interface ValidationError {
  field: string;
  value: string;
  code: string;
  message: string;
  severity: "warning" | "error";
}

export interface PaymentValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  canAutoFix: boolean;
  suggestedFixes?: Record<string, string>;
}

class PaymentValidationService {
  /**
   * Validate amount field
   */
  validateAmount(amount: string | number): ValidationError | null {
    let parsedAmount: number;

    if (typeof amount === "string") {
      // Check format
      if (!/^\d+(\.\d+)?$/.test(amount)) {
        return {
          field: "amount",
          value: String(amount),
          code: "INVALID_FORMAT",
          message: "Amount must be a valid number",
          severity: "error",
        };
      }
      parsedAmount = parseFloat(amount);
    } else {
      parsedAmount = amount;
    }

    // Check for NaN
    if (isNaN(parsedAmount)) {
      return {
        field: "amount",
        value: String(amount),
        code: "NOT_A_NUMBER",
        message: "Amount is not a valid number",
        severity: "error",
      };
    }

    // Check range
    if (parsedAmount < 1 || parsedAmount > 100_000) {
      return {
        field: "amount",
        value: String(amount),
        code: "OUT_OF_RANGE",
        message: `Amount must be between 1 and 100,000 MWK (got ${parsedAmount})`,
        severity: "error",
      };
    }

    // Check for whole numbers (mobile money typically uses whole numbers)
    if (!Number.isInteger(parsedAmount)) {
      return {
        field: "amount",
        value: String(amount),
        code: "MUST_BE_INTEGER",
        message: `Amounts must be whole numbers without decimals (got ${parsedAmount})`,
        severity: "error",
      };
    }

    // Warn on suspicious amounts
    if ([1, 10, 100, 1000].includes(parsedAmount)) {
      return {
        field: "amount",
        value: String(amount),
        code: "SUSPICIOUS_AMOUNT",
        message: `Amount ${parsedAmount} is a common test value - verify if intentional`,
        severity: "warning",
      };
    }

    return null;
  }

  /**
   * Validate phone number
   */
  validatePhoneNumber(phoneNumber: string): ValidationError | null {
    if (!phoneNumber || typeof phoneNumber !== "string") {
      return {
        field: "phoneNumber",
        value: String(phoneNumber),
        code: "EMPTY",
        message: "Phone number is required",
        severity: "error",
      };
    }

    // Trim and remove common formatting
    const cleaned = phoneNumber.trim().replace(/[\s\-()]/g, "");

    // Check length (Malawi numbers are typically 12-13 digits including country code)
    if (cleaned.length < 9 || cleaned.length > 15) {
      return {
        field: "phoneNumber",
        value: phoneNumber,
        code: "INVALID_LENGTH",
        message: `Phone number length invalid (${cleaned.length} digits). Expected 9-15 digits`,
        severity: "error",
      };
    }

    // Check for only digits
    if (!/^\d+$/.test(cleaned)) {
      return {
        field: "phoneNumber",
        value: phoneNumber,
        code: "INVALID_FORMAT",
        message: "Phone number must contain only digits",
        severity: "error",
      };
    }

    // Check for repeating digits (suspicious)
    if (/^(\d)\1{8,}$/.test(cleaned)) {
      return {
        field: "phoneNumber",
        value: phoneNumber,
        code: "REPEATING_DIGITS",
        message:
          "Phone number appears to have repeating digits - verify if valid",
        severity: "warning",
      };
    }

    return null;
  }

  /**
   * Validate recipient name (optional but recommended)
   */
  validateRecipientName(name: string | undefined): ValidationError | null {
    if (!name) return null;

    // Check length
    if (name.length < 2 || name.length > 100) {
      return {
        field: "recipientName",
        value: name,
        code: "INVALID_LENGTH",
        message: `Name must be 2-100 characters (got ${name.length})`,
        severity: "error",
      };
    }

    // Check for only spaces
    if (!/\S/.test(name)) {
      return {
        field: "recipientName",
        value: name,
        code: "ONLY_SPACES",
        message: "Name cannot contain only spaces",
        severity: "error",
      };
    }

    return null;
  }

  /**
   * Validate payment reference/transaction ID
   */
  validateReference(reference: string | undefined): ValidationError | null {
    if (!reference) return null;

    if (reference.length < 2 || reference.length > 50) {
      return {
        field: "reference",
        value: reference,
        code: "INVALID_LENGTH",
        message: `Reference must be 2-50 characters (got ${reference.length})`,
        severity: "error",
      };
    }

    return null;
  }

  /**
   * Validate idempotency key
   */
  validateIdempotencyKey(key: string): ValidationError | null {
    if (!key) {
      return {
        field: "idempotencyKey",
        value: key,
        code: "EMPTY",
        message: "Idempotency key is required to prevent duplicate payments",
        severity: "error",
      };
    }

    if (key.length < 10 || key.length > 100) {
      return {
        field: "idempotencyKey",
        value: key,
        code: "INVALID_LENGTH",
        message: `Idempotency key must be 10-100 characters (got ${key.length})`,
        severity: "error",
      };
    }

    return null;
  }

  /**
   * Validate entire payment object
   */
  async validatePayment(
    payment: {
      phoneNumber: string;
      amount: string | number;
      reference?: string;
      recipientName?: string;
      idempotencyKey?: string;
    },
    batchId: string,
  ): Promise<PaymentValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];
    const suggestedFixes: Record<string, string> = {};

    // Validate amount
    const amountError = this.validateAmount(payment.amount);
    if (amountError) {
      if (amountError.severity === "error") {
        errors.push(amountError);
      } else {
        warnings.push(amountError);
      }
    }

    // Validate phone number
    const phoneError = this.validatePhoneNumber(payment.phoneNumber);
    if (phoneError) {
      if (phoneError.severity === "error") {
        errors.push(phoneError);
      } else {
        warnings.push(phoneError);
      }
    }

    // Validate optional fields
    const nameError = this.validateRecipientName(payment.recipientName);
    if (nameError) errors.push(nameError);

    const refError = this.validateReference(payment.reference);
    if (refError) errors.push(refError);

    // Validate idempotency key
    const idempError = this.validateIdempotencyKey(
      payment.idempotencyKey || "",
    );
    if (idempError) errors.push(idempError);

    // Check for fraud indicators
    if (errors.length === 0) {
      const fraudCheck = await fraudDetectionService.checkPayment(
        payment.phoneNumber,
        typeof payment.amount === "string"
          ? parseFloat(payment.amount)
          : payment.amount,
        batchId,
      );

      if (fraudCheck.requiresManualReview) {
        warnings.push({
          field: "overall",
          value: `risk_score_${fraudCheck.riskScore}`,
          code: "FRAUD_RISK_DETECTED",
          message: `Payment flagged for manual review (risk score: ${fraudCheck.riskScore}). Reasons: ${fraudCheck.reasons.join("; ")}`,
          severity: "warning",
        });
      }

      if (fraudCheck.isFraudulent) {
        errors.push({
          field: "overall",
          value: `risk_score_${fraudCheck.riskScore}`,
          code: "FRAUD_DETECTED",
          message: `Payment blocked due to high fraud risk (score: ${fraudCheck.riskScore}). Reasons: ${fraudCheck.reasons.join("; ")}`,
          severity: "error",
        });
      }
    }

    // Check for duplicate in batch
    if (errors.length === 0 && payment.reference) {
      const existing = await db.batchItem.findFirst({
        where: {
          batchId,
          reference: payment.reference,
        },
      });

      if (existing) {
        errors.push({
          field: "reference",
          value: payment.reference,
          code: "DUPLICATE_REFERENCE",
          message: `Reference '${payment.reference}' already exists in this batch`,
          severity: "error",
        });
      }
    }

    const isValid = errors.length === 0;

    return {
      isValid,
      errors,
      warnings,
      canAutoFix: false,
      suggestedFixes:
        Object.keys(suggestedFixes).length > 0 ? suggestedFixes : undefined,
    };
  }

  /**
   * Validate entire batch before processing
   */
  async validateBatch(batchId: string): Promise<PaymentValidationResult> {
    const batchItems = await db.batchItem.findMany({
      where: { batchId },
    });

    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];

    // Validate batch size
    if (batchItems.length === 0) {
      errors.push({
        field: "batch",
        value: batchId,
        code: "EMPTY_BATCH",
        message: "Batch contains no items to process",
        severity: "error",
      });
    }

    if (batchItems.length > 100_000) {
      warnings.push({
        field: "batch",
        value: String(batchItems.length),
        code: "LARGE_BATCH",
        message: `Batch size (${batchItems.length}) is unusually large and may take time to process`,
        severity: "warning",
      });
    }

    // Check batch total amount
    const totalAmount = batchItems.reduce(
      (sum, item) => sum + item.amount.toNumber(),
      0,
    );
    if (totalAmount > 100_000_000) {
      warnings.push({
        field: "batch",
        value: String(totalAmount),
        code: "HIGH_TOTAL_AMOUNT",
        message: `Total batch amount (${totalAmount.toLocaleString()} MWK) is very high`,
        severity: "warning",
      });
    }

    // Check for all identical amounts (suspicious)
    const amounts = new Set(batchItems.map((item) => item.amount.toNumber()));
    if (amounts.size === 1) {
      warnings.push({
        field: "batch",
        value: String(Array.from(amounts)[0]),
        code: "IDENTICAL_AMOUNTS",
        message:
          "All payments in batch have identical amounts - unusual pattern",
        severity: "warning",
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      canAutoFix: false,
    };
  }
}

export const paymentValidationService = new PaymentValidationService();
