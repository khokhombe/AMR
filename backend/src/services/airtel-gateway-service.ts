import axios, { AxiosInstance } from "axios";
import { config } from "@/config/index";
import { AppError } from "@/utils/errors";

export interface AirtelPaymentRequest {
  phoneNumber: string;
  amount: number;
  reference: string;
}

export interface AirtelPaymentResponse {
  success: boolean;
  transactionId: string;
  status: string;
  message?: string;
}

export class AirtelGatewayService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.airtelApiUrl,
      timeout: 30000,
      headers: {
        Authorization: `Bearer ${config.airtelApiKey}`,
        "Content-Type": "application/json",
      },
    });
  }

  /**
   * Send payment to Airtel gateway
   * In production, this would call the actual Airtel API
   * For now, returns mock responses
   */
  async sendPayment(
    request: AirtelPaymentRequest,
  ): Promise<AirtelPaymentResponse> {
    try {
      // Mock implementation - replace with real API call in production
      // const response = await this.client.post('/v1/payments/send', {
      //   msisdn: request.phoneNumber,
      //   amount: request.amount,
      //   externalReference: request.reference,
      // });

      // Simulate network delay
      await this.delay(500);

      // Mock response - 80% success rate
      const isSuccess = Math.random() < 0.8;

      if (isSuccess) {
        return {
          success: true,
          transactionId: `ATL-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          status: "SENT",
        };
      } else {
        return {
          success: false,
          transactionId: "",
          status: "FAILED",
          message: "Insufficient balance",
        };
      }
    } catch (error) {
      console.error("Airtel gateway error:", error);
      throw new AppError(502, "Failed to communicate with payment gateway");
    }
  }

  /**
   * Check payment status
   */
  async checkPaymentStatus(transactionId: string): Promise<{ status: string }> {
    try {
      // Mock implementation
      // const response = await this.client.get(`/v1/payments/${transactionId}/status`);

      // Simulate network delay
      await this.delay(300);

      // Mock response - assume all payments succeeded after sending
      return {
        status: "CONFIRMED",
      };
    } catch (error) {
      console.error("Airtel gateway error:", error);
      throw new AppError(502, "Failed to check payment status");
    }
  }

  /**
   * Helper: delay for simulating network latency
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const airtelGatewayService = new AirtelGatewayService();
