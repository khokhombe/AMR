import axios, { AxiosInstance } from "axios";
import crypto from "crypto";
import { logger } from "@/utils/logger";

export interface AirtelPaymentRequest {
  reference: string;
  phoneNumber: string;
  amount: number;
  description: string;
  idempotencyKey: string;
}

export interface AirtelPaymentResponse {
  transactionId: string;
  status: "PENDING" | "CONFIRMED" | "FAILED";
  reference: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface AirtelTransactionStatus {
  transactionId: string;
  status: "PENDING" | "CONFIRMED" | "FAILED" | "CANCELLED";
  amount: number;
  phoneNumber: string;
  timestamp: string;
}

class AirtelMoneyClient {
  private client: AxiosInstance;
  private apiKey: string;
  private clientId: string;
  private clientSecret: string;
  private baseUrl: string;
  private maxRetries: number = 3;
  private retryDelay: number = 1000; // ms

  constructor() {
    this.apiKey = process.env.AIRTEL_API_KEY || "";
    this.clientId = process.env.AIRTEL_CLIENT_ID || "";
    this.clientSecret = process.env.AIRTEL_CLIENT_SECRET || "";
    this.baseUrl =
      process.env.AIRTEL_BASE_URL || "https://api.sandbox.airtel.africa";

    if (!this.apiKey || !this.clientId || !this.clientSecret) {
      logger.warn(
        "Airtel Money credentials not fully configured. Some features will be disabled.",
      );
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    // Add request interceptor for authentication
    this.client.interceptors.request.use((config) => {
      const timestamp = Math.floor(Date.now() / 1000);
      const signatureString = `${this.clientId}${timestamp}${this.clientSecret}`;
      const signature = crypto
        .createHash("sha256")
        .update(signatureString)
        .digest("hex");

      config.headers["X-Client-ID"] = this.clientId;
      config.headers["X-Timestamp"] = timestamp.toString();
      config.headers["X-Signature"] = signature;
      config.headers["Authorization"] = `Bearer ${this.apiKey}`;

      return config;
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        logger.error("Airtel API Error:", {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        });
        throw error;
      },
    );
  }

  /**
   * Send payment via Airtel Money
   */
  async sendPayment(
    request: AirtelPaymentRequest,
  ): Promise<AirtelPaymentResponse> {
    try {
      const response = await this.client.post(
        "/merchant/v1/payments",
        {
          reference: request.reference,
          subscriber: {
            phone: this.formatPhoneNumber(request.phoneNumber),
          },
          transaction: {
            amount: request.amount.toString(),
            currency: "MWK",
            description: request.description,
          },
        },
        {
          headers: {
            "X-Idempotency-Key": request.idempotencyKey,
          },
        },
      );

      return {
        transactionId: response.data.data.transaction_id,
        status: response.data.data.status === "DP" ? "PENDING" : "CONFIRMED",
        reference: response.data.data.reference,
      };
    } catch (error: any) {
      logger.error("Payment sending failed:", { error, request });
      return {
        transactionId: "",
        status: "FAILED",
        reference: request.reference,
        errorCode: error.response?.data?.code || "UNKNOWN_ERROR",
        errorMessage:
          error.response?.data?.message || error.message || "Payment failed",
      };
    }
  }

  /**
   * Check transaction status
   */
  async getTransactionStatus(
    transactionId: string,
  ): Promise<AirtelTransactionStatus> {
    try {
      const response = await this.client.get(
        `/merchant/v1/payments/${transactionId}`,
      );

      const data = response.data.data;
      return {
        transactionId: data.transaction_id,
        status: this.mapAirtelStatus(data.status),
        amount: parseFloat(data.amount),
        phoneNumber: data.subscriber.phone,
        timestamp: data.created_at,
      };
    } catch (error: any) {
      logger.error("Status check failed:", { error, transactionId });
      throw new Error(`Failed to fetch transaction status: ${error.message}`);
    }
  }

  /**
   * Refund a payment
   */
  async refundPayment(
    transactionId: string,
    amount: number,
    reason: string,
  ): Promise<{ success: boolean; refundId?: string; error?: string }> {
    try {
      const response = await this.client.post(
        `/merchant/v1/payments/${transactionId}/refunds`,
        {
          amount: amount.toString(),
          reason,
        },
      );

      return {
        success: true,
        refundId: response.data.data.refund_id,
      };
    } catch (error: any) {
      logger.error("Refund failed:", { error, transactionId, amount });
      return {
        success: false,
        error:
          error.response?.data?.message || error.message || "Refund failed",
      };
    }
  }

  /**
   * Get account balance
   */
  async getAccountBalance(): Promise<{
    balance: number;
    currency: string;
    timestamp: string;
  }> {
    try {
      const response = await this.client.get("/merchant/v1/wallet/balance");

      return {
        balance: parseFloat(response.data.data.balance),
        currency: response.data.data.currency,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      logger.error("Balance check failed:", { error });
      throw new Error(`Failed to fetch account balance: ${error.message}`);
    }
  }

  /**
   * List recent transactions
   */
  async listTransactions(limit: number = 50, offset: number = 0) {
    try {
      const response = await this.client.get(
        `/merchant/v1/payments?limit=${limit}&offset=${offset}`,
      );

      return {
        transactions: response.data.data.map((txn: any) => ({
          transactionId: txn.transaction_id,
          reference: txn.reference,
          amount: parseFloat(txn.amount),
          status: this.mapAirtelStatus(txn.status),
          phoneNumber: txn.subscriber.phone,
          createdAt: txn.created_at,
        })),
        total: response.data.pagination.total,
      };
    } catch (error: any) {
      logger.error("Transaction list failed:", { error });
      throw new Error(`Failed to fetch transactions: ${error.message}`);
    }
  }

  /**
   * Format phone number to Airtel format (+265XXXXXXXXX)
   */
  private formatPhoneNumber(phone: string): string {
    // Remove any non-digit characters
    let cleaned = phone.replace(/\D/g, "");

    // If starts with 0, replace with 265
    if (cleaned.startsWith("0")) {
      cleaned = "265" + cleaned.substring(1);
    }

    // If doesn't start with 265, add it
    if (!cleaned.startsWith("265")) {
      cleaned = "265" + cleaned;
    }

    return "+" + cleaned;
  }

  /**
   * Map Airtel status codes to internal status
   */
  private mapAirtelStatus(
    airtelStatus: string,
  ): "PENDING" | "CONFIRMED" | "FAILED" | "CANCELLED" {
    const statusMap: {
      [key: string]: "PENDING" | "CONFIRMED" | "FAILED" | "CANCELLED";
    } = {
      DP: "PENDING", // Debit In Progress
      DS: "CONFIRMED", // Debit Success
      DU: "FAILED", // Debit Unsuccessful
      RF: "CANCELLED", // Refunded
    };

    return statusMap[airtelStatus] || "PENDING";
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac("sha256", this.clientSecret)
      .update(payload)
      .digest("hex");

    return signature === expectedSignature;
  }
}

export const airtelMoneyClient = new AirtelMoneyClient();
