/**
 * Production-grade error handling
 * Standardized error codes and responses for all services
 */

export enum ErrorCode {
  // Validation errors (400s)
  INVALID_INPUT = "INVALID_INPUT",
  VALIDATION_FAILED = "VALIDATION_FAILED",
  IDEMPOTENCY_KEY_MISSING = "IDEMPOTENCY_KEY_MISSING",
  DUPLICATE_REQUEST = "DUPLICATE_REQUEST",
  FILE_TOO_LARGE = "FILE_TOO_LARGE",
  INVALID_FILE_FORMAT = "INVALID_FILE_FORMAT",

  // Fraud errors (400s)
  FRAUD_DETECTED = "FRAUD_DETECTED",
  FRAUD_RISK_HIGH = "FRAUD_RISK_HIGH",
  REQUIRES_MANUAL_REVIEW = "REQUIRES_MANUAL_REVIEW",
  PAYMENT_BLOCKED = "PAYMENT_BLOCKED",

  // Authentication/Authorization (401/403)
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  TOKEN_EXPIRED = "TOKEN_EXPIRED",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",

  // Not found (404)
  NOT_FOUND = "NOT_FOUND",
  BATCH_NOT_FOUND = "BATCH_NOT_FOUND",
  PAYMENT_NOT_FOUND = "PAYMENT_NOT_FOUND",
  PROVIDER_NOT_FOUND = "PROVIDER_NOT_FOUND",

  // Provider errors (502/503)
  PROVIDER_UNAVAILABLE = "PROVIDER_UNAVAILABLE",
  PROVIDER_ERROR = "PROVIDER_ERROR",
  CIRCUIT_BREAKER_OPEN = "CIRCUIT_BREAKER_OPEN",
  PROVIDER_RATE_LIMITED = "PROVIDER_RATE_LIMITED",
  PROVIDER_TIMEOUT = "PROVIDER_TIMEOUT",

  // Payment errors (400/502)
  PAYMENT_FAILED = "PAYMENT_FAILED",
  INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS",
  INVALID_RECIPIENT = "INVALID_RECIPIENT",
  PAYMENT_DECLINED = "PAYMENT_DECLINED",
  RECONCILIATION_FAILED = "RECONCILIATION_FAILED",

  // System errors (500s)
  INTERNAL_ERROR = "INTERNAL_ERROR",
  DATABASE_ERROR = "DATABASE_ERROR",
  ENCRYPTION_ERROR = "ENCRYPTION_ERROR",
  PROCESSING_ERROR = "PROCESSING_ERROR",
  NOTIFICATION_FAILED = "NOTIFICATION_FAILED",

  // Configuration errors (500s)
  MISCONFIGURED = "MISCONFIGURED",
  MISSING_CREDENTIALS = "MISSING_CREDENTIALS",
  INVALID_CONFIGURATION = "INVALID_CONFIGURATION",
}

export interface AppError {
  code: ErrorCode;
  message: string;
  statusCode: number;
  details?: Record<string, any>;
  retryable: boolean;
  timestamp: Date;
}

/**
 * Map error code to HTTP status code
 */
export function getHttpStatusCode(code: ErrorCode): number {
  // Validation errors
  if (
    [
      ErrorCode.INVALID_INPUT,
      ErrorCode.VALIDATION_FAILED,
      ErrorCode.IDEMPOTENCY_KEY_MISSING,
      ErrorCode.FILE_TOO_LARGE,
      ErrorCode.INVALID_FILE_FORMAT,
      ErrorCode.FRAUD_DETECTED,
      ErrorCode.FRAUD_RISK_HIGH,
      ErrorCode.REQUIRES_MANUAL_REVIEW,
      ErrorCode.PAYMENT_BLOCKED,
    ].includes(code)
  ) {
    return 400;
  }

  // Auth errors
  if (
    [
      ErrorCode.UNAUTHORIZED,
      ErrorCode.TOKEN_EXPIRED,
      ErrorCode.INVALID_CREDENTIALS,
    ].includes(code)
  ) {
    return 401;
  }

  if ([ErrorCode.FORBIDDEN].includes(code)) {
    return 403;
  }

  // Not found
  if (
    [
      ErrorCode.NOT_FOUND,
      ErrorCode.BATCH_NOT_FOUND,
      ErrorCode.PAYMENT_NOT_FOUND,
      ErrorCode.PROVIDER_NOT_FOUND,
    ].includes(code)
  ) {
    return 404;
  }

  // Duplicate
  if ([ErrorCode.DUPLICATE_REQUEST].includes(code)) {
    return 409;
  }

  // Rate limit
  if ([ErrorCode.PROVIDER_RATE_LIMITED].includes(code)) {
    return 429;
  }

  // Provider errors (temporary)
  if (
    [
      ErrorCode.PROVIDER_UNAVAILABLE,
      ErrorCode.CIRCUIT_BREAKER_OPEN,
      ErrorCode.PROVIDER_TIMEOUT,
    ].includes(code)
  ) {
    return 503;
  }

  // Provider errors (permanent)
  if (
    [
      ErrorCode.PROVIDER_ERROR,
      ErrorCode.PAYMENT_FAILED,
      ErrorCode.INVALID_RECIPIENT,
    ].includes(code)
  ) {
    return 502;
  }

  // Server errors
  return 500;
}

/**
 * Determine if error is retryable
 */
export function isRetryable(code: ErrorCode): boolean {
  return [
    ErrorCode.PROVIDER_UNAVAILABLE,
    ErrorCode.CIRCUIT_BREAKER_OPEN,
    ErrorCode.PROVIDER_TIMEOUT,
    ErrorCode.PROVIDER_RATE_LIMITED,
    ErrorCode.PROCESSING_ERROR,
    ErrorCode.DATABASE_ERROR,
    ErrorCode.NOTIFICATION_FAILED,
  ].includes(code);
}

/**
 * Create standardized error response
 */
export class APIError extends Error implements AppError {
  code: ErrorCode;
  message: string;
  statusCode: number;
  details?: Record<string, any>;
  retryable: boolean;
  timestamp: Date;

  constructor(code: ErrorCode, message: string, details?: Record<string, any>) {
    super(message);
    this.name = "APIError";
    this.code = code;
    this.message = message;
    this.statusCode = getHttpStatusCode(code);
    this.details = details;
    this.retryable = isRetryable(code);
    this.timestamp = new Date();

    Object.setPrototypeOf(this, APIError.prototype);
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        statusCode: this.statusCode,
        retryable: this.retryable,
        timestamp: this.timestamp,
        ...(this.details && { details: this.details }),
      },
    };
  }
}

/**
 * Common error creation helpers
 */
export const Errors = {
  // Validation
  invalidInput: (message: string, details?: Record<string, any>) =>
    new APIError(ErrorCode.INVALID_INPUT, message, details),
  validationFailed: (field: string, reason: string) =>
    new APIError(ErrorCode.VALIDATION_FAILED, `${field}: ${reason}`, {
      field,
      reason,
    }),
  idempotencyKeyMissing: () =>
    new APIError(
      ErrorCode.IDEMPOTENCY_KEY_MISSING,
      "Idempotency key is required",
    ),
  duplicateRequest: (details?: Record<string, any>) =>
    new APIError(
      ErrorCode.DUPLICATE_REQUEST,
      "This request was already processed",
      details,
    ),
  fileTooLarge: (maxSize: number) =>
    new APIError(
      ErrorCode.FILE_TOO_LARGE,
      `File exceeds maximum size of ${maxSize} bytes`,
    ),
  invalidFileFormat: (format: string) =>
    new APIError(
      ErrorCode.INVALID_FILE_FORMAT,
      `File format not supported: ${format}`,
    ),

  // Fraud
  fraudDetected: (riskScore: number, reasons: string[]) =>
    new APIError(
      ErrorCode.FRAUD_DETECTED,
      `Fraud detected (risk score: ${riskScore})`,
      {
        riskScore,
        reasons,
      },
    ),
  requiresManualReview: (riskScore: number, reasons: string[]) =>
    new APIError(
      ErrorCode.REQUIRES_MANUAL_REVIEW,
      `Payment flagged for manual review`,
      {
        riskScore,
        reasons,
      },
    ),

  // Auth
  unauthorized: () =>
    new APIError(ErrorCode.UNAUTHORIZED, "Authentication required"),
  forbidden: () =>
    new APIError(
      ErrorCode.FORBIDDEN,
      "You do not have permission to access this resource",
    ),
  tokenExpired: () =>
    new APIError(ErrorCode.TOKEN_EXPIRED, "Authentication token has expired"),
  invalidCredentials: () =>
    new APIError(ErrorCode.INVALID_CREDENTIALS, "Invalid email or password"),

  // Not found
  notFound: (resource: string) =>
    new APIError(ErrorCode.NOT_FOUND, `${resource} not found`),
  batchNotFound: (batchId: string) =>
    new APIError(ErrorCode.BATCH_NOT_FOUND, `Batch ${batchId} not found`),
  paymentNotFound: (paymentId: string) =>
    new APIError(ErrorCode.PAYMENT_NOT_FOUND, `Payment ${paymentId} not found`),
  providerNotFound: (providerId: string) =>
    new APIError(
      ErrorCode.PROVIDER_NOT_FOUND,
      `Provider ${providerId} not found`,
    ),

  // Provider
  providerUnavailable: (providerName: string) =>
    new APIError(
      ErrorCode.PROVIDER_UNAVAILABLE,
      `Payment provider ${providerName} is currently unavailable`,
    ),
  providerError: (message: string, details?: Record<string, any>) =>
    new APIError(
      ErrorCode.PROVIDER_ERROR,
      `Provider error: ${message}`,
      details,
    ),
  circuitBreakerOpen: (providerName: string) =>
    new APIError(
      ErrorCode.CIRCUIT_BREAKER_OPEN,
      `Provider ${providerName} is experiencing issues. Please try again later.`,
    ),
  providerRateLimited: (retryAfter?: number) =>
    new APIError(
      ErrorCode.PROVIDER_RATE_LIMITED,
      `Provider rate limit exceeded`,
      {
        retryAfter,
      },
    ),
  providerTimeout: () =>
    new APIError(ErrorCode.PROVIDER_TIMEOUT, "Provider request timed out"),

  // Payment
  paymentFailed: (reason: string, details?: Record<string, any>) =>
    new APIError(
      ErrorCode.PAYMENT_FAILED,
      `Payment failed: ${reason}`,
      details,
    ),
  insufficientFunds: () =>
    new APIError(ErrorCode.INSUFFICIENT_FUNDS, "Insufficient funds in account"),
  invalidRecipient: (reason: string) =>
    new APIError(ErrorCode.INVALID_RECIPIENT, `Invalid recipient: ${reason}`),

  // System
  internalError: (message?: string) =>
    new APIError(
      ErrorCode.INTERNAL_ERROR,
      message || "An unexpected error occurred",
    ),
  databaseError: (message?: string) =>
    new APIError(
      ErrorCode.DATABASE_ERROR,
      message || "Database operation failed",
    ),
  encryptionError: () =>
    new APIError(
      ErrorCode.ENCRYPTION_ERROR,
      "Failed to encrypt sensitive data",
    ),
  processingError: (message?: string) =>
    new APIError(
      ErrorCode.PROCESSING_ERROR,
      message || "Failed to process request",
    ),

  // Config
  misconfigured: (service: string) =>
    new APIError(
      ErrorCode.MISCONFIGURED,
      `${service} is not properly configured`,
    ),
  missingCredentials: (service: string) =>
    new APIError(
      ErrorCode.MISSING_CREDENTIALS,
      `Missing credentials for ${service}`,
    ),
};
