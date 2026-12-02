/**
 * SMS Gateway Service
 * Handles SMS communication via Africa's Talking
 * Sends SMS and manages incoming webhooks
 */

import axios, { AxiosInstance } from "axios";
import prisma from "@/config/db";
import { logger } from "@/utils/logger";
import {
  SendSMSRequest,
  SendSMSResponse,
  AfricasTalkingConfig,
  AfricasTalkingOutgoingSMSRequest,
  AfricasTalkingOutgoingSMSResponse,
  SMSLogEntry,
} from "./sms.types";
import { smsParserService } from "./sms-parser.service";

export class SMSGatewayService {
  private client: AxiosInstance;
  private config: AfricasTalkingConfig;
  private readonly baseUrl =
    process.env.AFRICAS_TALKING_BASE_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://api.africastalking.com"
      : "https://api.sandbox.africastalking.com");

  constructor() {
    this.config = {
      apiKey: process.env.AFRICAS_TALKING_API_KEY || "",
      username: process.env.AFRICAS_TALKING_USERNAME || "",
      phoneNumber: process.env.AFRICAS_TALKING_PHONE_NUMBER || "",
    };

    if (!this.config.apiKey || !this.config.username) {
      logger.warn(
        "Africa's Talking credentials not configured. SMS gateway disabled.",
      );
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        apiKey: this.config.apiKey,
        username: this.config.username,
      },
      timeout: 30000,
    });
  }

  /**
   * Send SMS to recipient
   * With fallback to offline mode if Africa's Talking is unavailable
   */
  async sendSMS(request: SendSMSRequest): Promise<SendSMSResponse> {
    try {
      // Validate configuration
      if (!this.config.apiKey || !this.config.username) {
        logger.error("Africa's Talking not configured");
        return {
          success: false,
          status: "FAILED",
          errorCode: "CONFIG_ERROR",
          errorMessage: "SMS gateway not configured",
          timestamp: new Date(),
        };
      }

      // Format phone number
      const recipient = this.normalizePhoneNumber(request.toNumber);

      logger.info("Sending SMS", {
        to: recipient,
        messageLength: request.message.length,
      });

      // Make API call to Africa's Talking
      const response = await this.client.post("/version1/messaging", {
        username: this.config.username,
        to: recipient,
        message: request.message,
      });

      const data = response.data as AfricasTalkingOutgoingSMSResponse;

      if (!data.SMSMessageData || data.SMSMessageData.Recipients.length === 0) {
        logger.error("Africa's Talking API error: No recipients in response");
        return {
          success: false,
          status: "FAILED",
          errorCode: "API_ERROR",
          errorMessage: "No recipient data in response",
          timestamp: new Date(),
        };
      }

      const recipient_data = data.SMSMessageData.Recipients[0];

      // Check if send was successful (status 100-101 = success)
      if (
        recipient_data.statusCode !== 100 &&
        recipient_data.statusCode !== 101
      ) {
        logger.error("Africa's Talking API error", {
          statusCode: recipient_data.statusCode,
          status: recipient_data.status,
        });

        return {
          success: false,
          status: "FAILED",
          messageId: recipient_data.messageId,
          errorCode: `STATUS_${recipient_data.statusCode}`,
          errorMessage: recipient_data.status,
          timestamp: new Date(),
        };
      }

      logger.info("SMS sent successfully", {
        messageId: recipient_data.messageId,
        recipient,
      });

      // Log SMS in database
      await this.logSMS({
        direction: "OUTGOING",
        provider: "AIRTEL",
        toNumber: recipient,
        message: request.message,
        messageId: recipient_data.messageId,
        status: "SENT",
        ...request.metadata,
      });

      return {
        success: true,
        messageId: recipient_data.messageId,
        status: "SENT",
        timestamp: new Date(),
      };
    } catch (error) {
      // Check if error is due to API unavailability (401, 503, connection refused)
      const isApiUnavailable =
        (error as any)?.code === "ECONNREFUSED" ||
        (error as any)?.code === "ENOTFOUND" ||
        (error as any)?.response?.status === 401 ||
        (error as any)?.response?.status === 503;

      if (isApiUnavailable) {
        logger.warn(
          "Africa's Talking API unavailable - falling back to offline mode",
          {
            errorCode: (error as any)?.code,
            statusCode: (error as any)?.response?.status,
            message: (error as any)?.message,
          },
        );

        // Queue SMS for later delivery when online
        try {
          const offlineMessageId = `OFFLINE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          const recipient = this.normalizePhoneNumber(request.toNumber);

          await this.logSMS({
            direction: "OUTGOING",
            provider: "AIRTEL",
            toNumber: recipient,
            message: request.message,
            messageId: offlineMessageId,
            status: "QUEUED",
            errorMessage: "API unavailable - queued for later delivery",
            paymentId: request.metadata?.paymentId,
            ...request.metadata,
          });

          logger.info("SMS queued for offline delivery", {
            messageId: offlineMessageId,
            recipient,
          });

          return {
            success: true, // Return success (message will be delivered when online)
            messageId: offlineMessageId,
            status: "QUEUED",
            errorMessage:
              "Queued for later delivery - API temporarily unavailable",
            timestamp: new Date(),
          };
        } catch (logError) {
          logger.error("Failed to queue SMS for offline delivery", logError);
        }
      }

      logger.error("Error sending SMS:", error);

      return {
        success: false,
        status: "FAILED",
        errorCode: "SEND_ERROR",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date(),
      };
    }
  }

  /**
   * Handle incoming SMS webhook from Africa's Talking
   */
  async handleIncomingSMS(payload: {
    from: string;
    to: string;
    text: string;
    date: string;
    id?: string;
    linkId?: string;
  }): Promise<void> {
    try {
      logger.info("Received incoming SMS webhook", {
        from: payload.from,
        messageLength: payload.text.length,
      });

      // Log raw SMS
      const smsLog = await prisma.sMSLog.create({
        data: {
          direction: "INCOMING",
          provider: "AIRTEL", // Default, could be detected from metadata
          fromNumber: payload.from,
          toNumber: payload.to,
          message: payload.text,
          messageId: payload.id || payload.linkId,
          status: "RECEIVED",
        },
      });

      // Try to parse the SMS
      const parsed = await smsParserService.parse(payload.text);

      if (!parsed) {
        logger.warn("Could not parse incoming SMS", { message: payload.text });

        // Update log as unparsed
        await prisma.sMSLog.update({
          where: { id: smsLog.id },
          data: {
            status: "FAILED",
            errorMessage: "Could not parse SMS message",
            parsed: false,
          },
        });

        return;
      }

      logger.info("Parsed SMS successfully", {
        reference: parsed.reference,
        amount: parsed.amount,
        status: parsed.status,
      });

      // Update log as parsed
      await prisma.sMSLog.update({
        where: { id: smsLog.id },
        data: {
          status: "PARSED",
          parsed: true,
          parsedData: parsed as any,
        },
      });

      // Try to find matching payment by reference
      const payment = await prisma.payment.findFirst({
        where: {
          batch: {
            items: {
              some: {
                reference: parsed.reference,
              },
            },
          },
        },
        include: {
          batch: true,
          batchItem: true,
        },
      });

      if (!payment) {
        logger.warn("No matching payment found for reference", {
          reference: parsed.reference,
        });

        // Update log with no match
        await prisma.sMSLog.update({
          where: { id: smsLog.id },
          data: {
            errorMessage: "No matching payment found",
          },
        });

        return;
      }

      // Update payment status based on SMS
      const newStatus = parsed.status === "SUCCESS" ? "CONFIRMED" : "FAILED";

      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: newStatus,
          processedAt: new Date(parsed.timestamp || Date.now()),
          transactionId: parsed.reference,
          errorMessage: parsed.status === "FAILED" ? "Payment failed" : null,
          providerResponse: {
            ...(payment.providerResponse as any || {}),
            smsConfirmation: parsed,
          },
        },
      });

      // Update batch item status
      await prisma.batchItem.update({
        where: { id: payment.batchItemId },
        data: {
          status: newStatus === "CONFIRMED" ? "CONFIRMED" : "FAILED",
        },
      });

      logger.info("Payment status updated via SMS", {
        paymentId: payment.id,
        reference: parsed.reference,
        newStatus,
      });

      // Trigger reconciliation if confirmed
      if (newStatus === "CONFIRMED") {
        // Queue for reconciliation
        // This would typically be a background job or event
        logger.info("Payment confirmed via SMS - queued for reconciliation", {
          paymentId: payment.id,
        });
      }
    } catch (error) {
      logger.error("Error handling incoming SMS:", error);
      throw error;
    }
  }

  /**
   * Log SMS to database
   */
  private async logSMS(
    logEntry: SMSLogEntry & Record<string, any>,
  ): Promise<void> {
    try {
      const {
        direction,
        provider,
        fromNumber,
        toNumber,
        message,
        messageId,
        status,
        parsed,
        parsedData,
        errorMessage,
        errorCode,
        paymentId,
        ...rest
      } = logEntry;

      await prisma.sMSLog.create({
        data: {
          direction,
          provider,
          fromNumber,
          toNumber,
          message,
          messageId,
          status,
          parsed,
          parsedData: parsedData as any,
          errorMessage,
          errorCode,
          paymentId,
          // Store any additional metadata
          ...(rest.batchId && { batch: { connect: { id: rest.batchId } } }),
        },
      });
    } catch (error) {
      logger.error("Error logging SMS:", error);
      // Don't throw - logging failures shouldn't break payment flow
    }
  }

  /**
   * Check SMS delivery status (polling)
   */
  async checkDeliveryStatus(messageId: string): Promise<string> {
    try {
      // This would call Africa's Talking API to check message status
      // For now, return cached status from database

      const smsLog = await prisma.sMSLog.findFirst({
        where: { messageId },
      });

      if (!smsLog) {
        return "NOT_FOUND";
      }

      return smsLog.status;
    } catch (error) {
      logger.error("Error checking SMS status:", error);
      return "UNKNOWN";
    }
  }

  /**
   * Retry failed SMS with exponential backoff
   * Actually re-sends the SMS after the backoff delay
   */
  async retryFailedSMS(
    smsLogId: string,
    maxRetries: number = 3,
  ): Promise<boolean> {
    try {
      const smsLog = await prisma.sMSLog.findUnique({
        where: { id: smsLogId },
      });

      if (!smsLog) {
        logger.error("SMS log not found for retry", { smsLogId });
        return false;
      }

      if (smsLog.direction !== "OUTGOING") {
        logger.warn("Cannot retry incoming SMS", { smsLogId });
        return false;
      }

      if (smsLog.retryCount >= maxRetries) {
        logger.error("Max retries exceeded for SMS", { smsLogId });
        return false;
      }

      // Calculate backoff delay (exponential: 2s, 4s, 8s, etc.)
      const delayMs = Math.pow(2, smsLog.retryCount) * 1000;

      logger.info("Retrying SMS", {
        smsLogId,
        retryCount: smsLog.retryCount + 1,
        delayMs,
      });

      // Update retry count
      await prisma.sMSLog.update({
        where: { id: smsLogId },
        data: {
          retryCount: smsLog.retryCount + 1,
          nextRetryAt: new Date(Date.now() + delayMs),
        },
      });

      // Wait for backoff delay
      await new Promise((resolve) => setTimeout(resolve, delayMs));

      // Actually re-send the SMS
      if (smsLog.toNumber && smsLog.message) {
        const result = await this.sendSMS({
          toNumber: smsLog.toNumber,
          message: smsLog.message,
        });

        if (result.success) {
          // Update the SMS log with new message ID
          await prisma.sMSLog.update({
            where: { id: smsLogId },
            data: {
              status: "SENT",
              messageId: result.messageId,
              nextRetryAt: null,
            },
          });
          logger.info("SMS retry successful", { smsLogId, messageId: result.messageId });
          return true;
        } else {
          // Update status to FAILED
          await prisma.sMSLog.update({
            where: { id: smsLogId },
            data: {
              status: "FAILED",
              errorMessage: result.errorMessage,
            },
          });
          logger.error("SMS retry failed", { smsLogId, error: result.errorMessage });
          return false;
        }
      }

      return false;
    } catch (error) {
      logger.error("Error retrying SMS:", error);
      return false;
    }
  }

  /**
   * Normalize phone number to format expected by Africa's Talking
   * Format: +265XXXXXXXXX
   */
  private normalizePhoneNumber(phone: string): string {
    // Remove all non-digits
    const digits = phone.replace(/\D/g, "");

    // If starts with 0, replace with 265
    if (digits.startsWith("0")) {
      return "+265" + digits.substring(1);
    }

    // If starts with 265 (without +), add +
    if (digits.startsWith("265")) {
      return "+" + digits;
    }

    // If doesn't start with 265, assume Malawi
    return "+265" + digits;
  }

  /**
   * Health check - verify Africa's Talking connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      if (!this.config.apiKey || !this.config.username) {
        logger.warn("Africa's Talking not configured - health check failed", {
          hasApiKey: !!this.config.apiKey,
          hasUsername: !!this.config.username,
        });
        return false;
      }

      // Log credentials being used (for debugging)
      logger.info("Testing Africa's Talking connection", {
        username: this.config.username,
        apiKeyPreview: this.config.apiKey.substring(0, 20) + "...",
        baseUrl: this.baseUrl,
      });

      // Try a simple API call (GET request to /version1/user)
      const response = await this.client.get(
        `/version1/user?username=${this.config.username}`,
      );

      logger.info("Africa's Talking health check: OK", {
        statusCode: response.status,
        hasData: !!response.data,
        userStatus: (response.data as any)?.UserState,
      });
      return !!response.data;
    } catch (error) {
      const errorDetails =
        error instanceof Error
          ? {
              message: error.message,
              code: (error as any).code,
              status: (error as any).response?.status,
              statusText: (error as any).response?.statusText,
              data: (error as any).response?.data,
              config: {
                url: (error as any).config?.url,
                headers: Object.keys((error as any).config?.headers || {}),
              },
            }
          : error;

      logger.error("Africa's Talking health check failed:", errorDetails);
      return false;
    }
  }
}

// Export singleton instance
export const smsGatewayService = new SMSGatewayService();
