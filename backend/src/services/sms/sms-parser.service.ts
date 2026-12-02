/**
 * SMS Parser Service
 * Parses mobile money confirmation SMS from various providers
 * Extracts: reference, amount, status, recipient, timestamp
 */

import { logger } from "@/utils/logger";
import {
  ParsedSMS,
  AirtelSMSFormat,
  TNMSMSFormat,
  SMS_PATTERNS,
  normalizePhoneNumber,
  parseCurrencyAmount,
  parseDateString,
} from "./sms.types";

export class SMSParserService {
  /**
   * Main parse method - detects provider and parses accordingly
   */
  async parse(message: string): Promise<ParsedSMS | null> {
    if (!message || message.trim().length === 0) {
      logger.warn("SMS Parser: Empty message");
      return null;
    }

    const trimmed = message.trim();

    // Try Airtel first (most common in Malawi)
    const airtelResult = this.parseAirtelSMS(trimmed);
    if (airtelResult) {
      return {
        ...airtelResult,
        provider: "AIRTEL",
        confidence: 0.95,
      };
    }

    // Try TNM Mpamba
    const tnmResult = this.parseTNMSMS(trimmed);
    if (tnmResult) {
      return {
        ...tnmResult,
        provider: "MPAMBA",
        confidence: 0.95,
      };
    }

    // Try M-Pesa (for future regional expansion)
    const mpesaResult = this.parseMPesaSMS(trimmed);
    if (mpesaResult) {
      return {
        ...mpesaResult,
        provider: "UNKNOWN",
        confidence: 0.8,
      };
    }

    // If we can't parse it, log and return null
    logger.warn("SMS Parser: Could not parse SMS", { message: trimmed });
    return null;
  }

  /**
   * Parse Airtel Money SMS confirmations
   *
   * Examples:
   * "Amount K1,000.00 sent to +265888123456. Ref: ATL-JAN-12345. Thank you."
   * "Amount K500 sent to 0888888888. Ref: ATL-JAN-67890 on 19/01/2026 at 14:30"
   * "Transaction failed. Ref: ATL-JAN-00001. Reason: Insufficient balance."
   */
  private parseAirtelSMS(message: string): AirtelSMSFormat | null {
    try {
      const isFailed = SMS_PATTERNS.AIRTEL_FAILURE.status.test(message);
      const pattern = isFailed
        ? SMS_PATTERNS.AIRTEL_FAILURE
        : SMS_PATTERNS.AIRTEL_SUCCESS;

      // Extract reference (required)
      const refMatch = message.match(pattern.reference);
      if (!refMatch) {
        logger.debug("Airtel SMS: No reference found");
        return null;
      }
      const reference = refMatch[1].trim();

      // Extract recipient (required)
      const recipientMatch = message.match(pattern.recipient);
      if (!recipientMatch) {
        logger.debug("Airtel SMS: No recipient found");
        return null;
      }
      const recipient = normalizePhoneNumber(recipientMatch[1]);

      // Extract amount (required for success, optional for failure)
      const amountMatch = message.match(pattern.amount);
      let amount = 0;
      if (amountMatch) {
        amount = parseCurrencyAmount(amountMatch[1]);
      }

      // Extract timestamp (optional)
      let timestamp: Date | undefined;
      const timestampMatch = message.match(pattern.timestamp);
      if (timestampMatch) {
        timestamp = parseDateString(timestampMatch[1], timestampMatch[2]);
      } else {
        timestamp = new Date(); // Use current time if not provided
      }

      // Extract failure reason if applicable
      let reason = "";
      if (isFailed && pattern.reason) {
        const reasonMatch = message.match(pattern.reason);
        if (reasonMatch) {
          reason = reasonMatch[1].trim();
        }
      }

      return {
        reference,
        amount,
        currency: "MWK",
        recipient,
        status: isFailed ? "FAILED" : "SUCCESS",
        timestamp,
        rawMessage: message,
      };
    } catch (error) {
      logger.error("Error parsing Airtel SMS:", error);
      return null;
    }
  }

  /**
   * Parse TNM Mpamba SMS confirmations
   *
   * Examples:
   * "Mpamba success. You have sent K1,000 to 0888123456. Ref: TXN-12345"
   * "Mpamba transaction failed. Amount K500. Ref: TXN-67890. Reason: Invalid number"
   */
  private parseTNMSMS(message: string): TNMSMSFormat | null {
    try {
      // Check if this is TNM Mpamba (should contain "Mpamba")
      if (!/mpamba/i.test(message)) {
        return null;
      }

      const isFailed = SMS_PATTERNS.TNM_FAILURE.status.test(message);
      const pattern = isFailed
        ? SMS_PATTERNS.TNM_FAILURE
        : SMS_PATTERNS.TNM_SUCCESS;

      // Extract reference (required)
      const refMatch = message.match(pattern.reference);
      if (!refMatch) {
        logger.debug("TNM SMS: No reference found");
        return null;
      }
      const reference = refMatch[1].trim();

      // Extract recipient (required)
      const recipientMatch = message.match(pattern.recipient);
      if (!recipientMatch) {
        logger.debug("TNM SMS: No recipient found");
        return null;
      }
      const recipient = normalizePhoneNumber(recipientMatch[1]);

      // Extract amount
      const amountMatch = message.match(pattern.amount);
      let amount = 0;
      if (amountMatch) {
        amount = parseCurrencyAmount(amountMatch[1]);
      }

      return {
        reference,
        amount,
        currency: "MWK",
        recipient,
        status: isFailed ? "FAILED" : "SUCCESS",
        timestamp: new Date(),
        rawMessage: message,
      };
    } catch (error) {
      logger.error("Error parsing TNM SMS:", error);
      return null;
    }
  }

  /**
   * Parse M-Pesa SMS confirmations (for future regional expansion)
   * Only returns result if message looks like M-Pesa
   *
   * Examples:
   * "M-Pesa: You have received Ksh 5,000 from John Doe. New balance is Ksh 20,000."
   * "M-Pesa payment to 0777123456 for amount Ksh 1,000 was successful on 19/01/2026."
   */
  private parseMPesaSMS(message: string): ParsedSMS | null {
    try {
      // Check if this looks like M-Pesa
      if (!/m-pesa|mpesa/i.test(message)) {
        return null;
      }

      const isFailed = /failed|declined|rejected/i.test(message);

      // Extract recipient
      const recipientMatch = message.match(/to\s+(\d{9,10})/i);
      if (!recipientMatch) {
        return null;
      }
      const recipient = normalizePhoneNumber(recipientMatch[1]);

      // Extract amount (Ksh format)
      const amountMatch = message.match(/[Kk]sh\s*([\d,]+\.?\d*)/i);
      let amount = 0;
      if (amountMatch) {
        amount = parseCurrencyAmount(amountMatch[1]);
      }

      // Extract reference/receipt
      const referenceMatch = message.match(/receipt:\s*([A-Z0-9]+)/i);
      const reference = referenceMatch
        ? referenceMatch[1]
        : "MPESA-" + Date.now();

      return {
        provider: "UNKNOWN", // Will be classified by caller
        reference,
        amount,
        currency: "KES",
        recipient,
        status: isFailed ? "FAILED" : "SUCCESS",
        timestamp: new Date(),
        rawMessage: message,
        confidence: 0.7,
      };
    } catch (error) {
      logger.error("Error parsing M-Pesa SMS:", error);
      return null;
    }
  }

  /**
   * Check if a message is likely a payment confirmation
   */
  isLikelyPaymentSMS(message: string): boolean {
    if (!message) return false;

    const paymentKeywords = [
      /amount/i,
      /sent/i,
      /payment/i,
      /transaction/i,
      /ref/i,
      /successful|failed/i,
    ];

    const matches = paymentKeywords.filter((pattern) =>
      pattern.test(message),
    ).length;

    // Need at least 3 keywords to be confident
    return matches >= 3;
  }

  /**
   * Extract reference number from raw SMS
   * Useful for matching before full parsing
   */
  extractReference(message: string): string | null {
    // Try common reference patterns
    const patterns = [
      /Ref:\s*([A-Z0-9\-]+)/i,
      /reference:\s*([A-Z0-9\-]+)/i,
      /TXN:\s*([A-Z0-9\-]+)/i,
      /receipt:\s*([A-Z0-9]+)/i,
    ];

    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return null;
  }

  /**
   * Extract amount from raw SMS
   * Useful for validation
   */
  extractAmount(message: string): number | null {
    const patterns = [
      /K([\d,]+\.?\d*)/i, // K1,000
      /[Kk]sh\s*([\d,]+\.?\d*)/i, // Ksh 1,000
      /amount[:\s]+([\d,]+\.?\d*)/i, // Amount: 1000
    ];

    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match) {
        return parseCurrencyAmount(match[1]);
      }
    }

    return null;
  }
}

// Export singleton instance
export const smsParserService = new SMSParserService();
