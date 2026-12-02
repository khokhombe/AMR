/**
 * SMS Types & Interfaces
 * Shared types for SMS gateway and parsing services
 */

// ============================================================================
// PARSED SMS FORMATS
// ============================================================================

export interface ParsedSMS {
  provider: "AIRTEL" | "MPAMBA" | "TNM" | "UNKNOWN";
  reference: string;
  amount: number;
  currency: string;
  recipient: string;
  status: "SUCCESS" | "FAILED" | "PENDING";
  timestamp: Date;
  rawMessage: string;
  confidence: number; // 0-1, how confident we are about the parse
  reasons?: string[]; // Why parsing failed if confidence < 1
}

// ============================================================================
// SMS GATEWAY REQUESTS/RESPONSES
// ============================================================================

export interface SendSMSRequest {
  toNumber: string; // Recipient phone number
  message: string; // SMS body
  provider?: string; // SMS provider to use (default: AFRICAS_TALKING)
  metadata?: Record<string, any>; // Additional context (batchId, paymentId, etc.)
}

export interface SendSMSResponse {
  success: boolean;
  messageId?: string; // ID from SMS gateway for tracking
  status: string; // 'QUEUED', 'SENT', 'FAILED'
  errorCode?: string;
  errorMessage?: string;
  timestamp: Date;
}

export interface IncomingSMSWebhook {
  from: string; // Sender phone number
  to: string; // Recipient (your short code)
  text: string; // SMS body
  date: string; // ISO timestamp or Unix timestamp
  id?: string; // Message ID from gateway
  networkCode?: string; // Network code (for multi-provider)
  linkId?: string; // Link ID from Africa's Talking
}

// ============================================================================
// SMS LOG EVENTS
// ============================================================================

export interface SMSLogEntry {
  direction: "INCOMING" | "OUTGOING";
  provider: string; // 'AIRTEL', 'MPAMBA', 'TNM'
  fromNumber?: string; // For incoming
  toNumber?: string; // For outgoing
  message: string;
  messageId?: string;
  status: "QUEUED" | "SENT" | "DELIVERED" | "FAILED" | "PARSED";
  parsed?: boolean;
  parsedData?: ParsedSMS;
  paymentId?: string;
  errorMessage?: string;
  errorCode?: string;
}

// ============================================================================
// AIRTEL MONEY SMS FORMATS
// ============================================================================

/**
 * Airtel Money SMS confirmation formats
 * Variations we need to handle:
 */
export interface AirtelSMSFormat {
  // Standard success: "Amount K1,000.00 sent to 0888123456. Ref: ATL-12345. Thank you."
  // Standard failure: "Transaction failed. Ref: ATL-12345. Reason: Insufficient balance."
  // Some include date/time: "on 19/01/2026 at 14:30"
  reference: string;
  amount: number;
  currency: string;
  recipient: string;
  status: "SUCCESS" | "FAILED";
  timestamp: Date;
  rawMessage: string;
}

// ============================================================================
// TNM MPAMBA SMS FORMATS
// ============================================================================

/**
 * TNM Mpamba SMS confirmation formats
 * Similar to Airtel but with different wording
 */
export interface TNMSMSFormat {
  // "Mpamba success. You have sent K1,000 to 0888123456. Ref: TXN-12345"
  reference: string;
  amount: number;
  currency: string;
  recipient: string;
  status: "SUCCESS" | "FAILED";
  timestamp: Date;
  rawMessage: string;
}

// ============================================================================
// SMS TEMPLATES
// ============================================================================

export interface SMSTemplate {
  key: string; // 'PAYMENT_REQUEST', 'PAYMENT_CONFIRMED', 'PAYMENT_FAILED'
  subject: string; // For clarity
  template: string; // With placeholders: {amount}, {recipient}, {reference}
  variables: string[]; // Which variables are needed
}

export const SMS_TEMPLATES: Record<string, SMSTemplate> = {
  PAYMENT_REQUEST: {
    key: "PAYMENT_REQUEST",
    subject: "Payment initiated",
    template:
      "Payment of K{amount} has been initiated to {recipient}. Reply OK to confirm or CANCEL to reject. Ref: {reference}",
    variables: ["amount", "recipient", "reference"],
  },

  PAYMENT_CONFIRMED: {
    key: "PAYMENT_CONFIRMED",
    subject: "Payment successful",
    template:
      "K{amount} successfully sent to {recipient}. Ref: {reference}. Thank you!",
    variables: ["amount", "recipient", "reference"],
  },

  PAYMENT_FAILED: {
    key: "PAYMENT_FAILED",
    subject: "Payment failed",
    template:
      "Payment of K{amount} to {recipient} failed. Reason: {reason}. Please contact support. Ref: {reference}",
    variables: ["amount", "recipient", "reason", "reference"],
  },

  BATCH_STATUS: {
    key: "BATCH_STATUS",
    subject: "Batch status update",
    template:
      'Batch "{batchName}": {successful} successful, {failed} failed out of {total} payments.',
    variables: ["batchName", "successful", "failed", "total"],
  },
};

// ============================================================================
// REGEX PATTERNS FOR SMS PARSING
// ============================================================================

export const SMS_PATTERNS = {
  // Airtel patterns
  AIRTEL_SUCCESS: {
    // "Amount K1,000.00 sent to +265888123456. Ref: ATL-123-ABC. Thank you."
    amount: /Amount\s+K([\d,]+\.?\d*)/i,
    recipient: /to\s+(\+?265\d{9}|0\d{9})/,
    reference: /Ref:\s*([A-Z0-9\-]+)/i,
    timestamp: /on\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+at\s+(\d{1,2}:\d{2})/,
    status: /successful|sent|completed/i,
    reason: /Reason:\s*([^.]+)/i,
  },

  AIRTEL_FAILURE: {
    amount: /Amount\s+K([\d,]+\.?\d*)/i,
    recipient: /to\s+(\+?265\d{9}|0\d{9})/,
    reference: /Ref:\s*([A-Z0-9\-]+)/i,
    timestamp: /on\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+at\s+(\d{1,2}:\d{2})/,
    reason: /Reason:\s*([^.]+)/i,
    status: /failed|declined|rejected/i,
  },

  // TNM Mpamba patterns
  TNM_SUCCESS: {
    // "Mpamba success. You have sent K1,000 to 0888123456. Ref: TXN-12345"
    amount: /sent\s+K([\d,]+\.?\d*)/i,
    recipient: /to\s+(\+?265\d{9}|0\d{9})/,
    reference: /Ref:\s*([A-Z0-9\-]+)/i,
    status: /success|successful/i,
  },

  TNM_FAILURE: {
    amount: /K([\d,]+\.?\d*)/i,
    recipient: /to\s+(\+?265\d{9}|0\d{9})/,
    reference: /Ref:\s*([A-Z0-9\-]+)/i,
    reason: /Reason:\s*([^.]+)|[Ff]ailed/i,
    status: /failed|error/i,
  },

  // M-Pesa patterns (for future support)
  MPESA_SUCCESS: {
    // "M-Pesa receipt: MPESA01ABC. You have sent Ksh 1,000 to 0888123456 on 19/01/2026 at 14:30."
    amount: /sent\s+[A-Za-z]{0,3}\s*([\d,]+\.?\d*)/i,
    recipient: /to\s+(\+?265\d{9}|0\d{9})/,
    reference: /receipt:\s*([A-Z0-9]+)/i,
    timestamp: /on\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+at\s+(\d{1,2}:\d{2})/,
    status: /sent|successful/i,
  },
};

// ============================================================================
// AFRICA'S TALKING SPECIFIC
// ============================================================================

export interface AfricasTalkingConfig {
  apiKey: string;
  username: string;
  phoneNumber: string; // Your short code or long number for sending
  webhookPassword?: string; // For webhook signature verification
}

export interface AfricasTalkingOutgoingSMSRequest {
  recipients: string[];
  message: string;
}

export interface AfricasTalkingOutgoingSMSResponse {
  SMSMessageData: {
    Message: string;
    Recipients: Array<{
      statusCode: number;
      number: string;
      status: string;
      cost: string;
      messageId: string;
    }>;
  };
}

// ============================================================================
// UTILS
// ============================================================================

/**
 * Format phone number to standard format (265XXXXXXXXX)
 */
export function normalizePhoneNumber(phone: string): string {
  // Remove common prefixes and formatting
  let normalized = phone.replace(/\D/g, ""); // Remove non-digits

  // If starts with 0, replace with 265
  if (normalized.startsWith("0")) {
    normalized = "265" + normalized.substring(1);
  }

  // If doesn't start with 265, assume it's Malawi
  if (!normalized.startsWith("265")) {
    normalized = "265" + normalized;
  }

  return normalized;
}

/**
 * Format currency amount (remove K prefix, parse decimal)
 */
export function parseCurrencyAmount(amountStr: string): number {
  return parseFloat(amountStr.replace(/[^0-9.]/g, ""));
}

/**
 * Parse date string in various formats
 */
export function parseDateString(dateStr: string, timeStr?: string): Date {
  // Handle "19/01/2026" format
  if (dateStr.match(/\d{1,2}\/\d{1,2}\/\d{4}/)) {
    const [day, month, year] = dateStr.split("/").map(Number);
    const [hour, minute] = timeStr ? timeStr.split(":").map(Number) : [0, 0];
    return new Date(year, month - 1, day, hour || 0, minute || 0);
  }

  // Try ISO format or other standard formats
  return new Date(dateStr);
}
