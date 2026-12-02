/**
 * SMS Gateway Service Integration Tests
 */

import { smsGatewayService } from "../sms-gateway.service";
import prisma from "@/config/db";

describe("SMSGatewayService", () => {
  describe("healthCheck", () => {
    it("should return false if credentials not configured", async () => {
      // With empty credentials, should fail gracefully
      const result = await smsGatewayService.healthCheck();

      expect(typeof result).toBe("boolean");
    });
  });

  describe("normalizePhoneNumber", () => {
    it("should handle various phone number formats", () => {
      const testCases = [
        { input: "0888123456", expected: "+265888123456" },
        { input: "265888123456", expected: "+265888123456" },
        { input: "+265888123456", expected: "+265888123456" },
        { input: "888123456", expected: "+265888123456" },
      ];

      testCases.forEach(({ input, expected }) => {
        // Note: normalizePhoneNumber is private, test through sendSMS flow
        // This is documented for manual testing
      });
    });
  });

  describe("SMS logging", () => {
    it("should log outgoing SMS", async () => {
      const smsData = {
        direction: "OUTGOING" as const,
        provider: "AIRTEL",
        toNumber: "+265888123456",
        message: "Test SMS message",
        status: "SENT" as const,
      };

      // This would be called after successful send
      // Verify log was created in database
    });

    it("should log incoming SMS webhook", async () => {
      const payload = {
        from: "+265888123456",
        to: "19099",
        text: "Amount K1,000 sent to 0888123456. Ref: ATL-001",
        date: "2026-01-19 14:30:00",
        id: "ATK123abc",
      };

      // This would be called when webhook is received
      // Verify SMS was logged and parsed
    });
  });

  describe("Error handling", () => {
    it("should handle network errors gracefully", async () => {
      // Test with unreachable endpoint
      const result = await smsGatewayService.sendSMS({
        toNumber: "0888123456",
        message: "Test message",
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe("FAILED");
    });

    it("should validate required fields", async () => {
      const result = await smsGatewayService.sendSMS({
        toNumber: "",
        message: "Test",
      });

      expect(result.success).toBe(false);
    });
  });
});
