/**
 * SMS Parser Service Tests
 */

import { smsParserService } from "../sms-parser.service";

describe("SMSParserService", () => {
  describe("parseAirtelSMS", () => {
    it("should parse successful Airtel SMS", async () => {
      const message =
        "Amount K1,000.00 sent to +265888123456. Ref: ATL-JAN-12345. Thank you.";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.provider).toBe("AIRTEL");
      expect(result?.reference).toBe("ATL-JAN-12345");
      expect(result?.amount).toBe(1000);
      expect(result?.recipient).toBe("265888123456");
      expect(result?.status).toBe("SUCCESS");
      expect(result?.currency).toBe("MWK");
    });

    it("should parse Airtel SMS with different number format", async () => {
      const message =
        "Amount K500 sent to 0888888888. Ref: ATL-JAN-67890 on 19/01/2026 at 14:30";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.amount).toBe(500);
      expect(result?.recipient).toBe("265888888888");
      expect(result?.reference).toBe("ATL-JAN-67890");
    });

    it("should parse failed Airtel SMS", async () => {
      const message =
        "Transaction failed. Ref: ATL-JAN-00001. Reason: Insufficient balance.";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.status).toBe("FAILED");
      expect(result?.reference).toBe("ATL-JAN-00001");
    });

    it("should handle phone numbers with + prefix", async () => {
      const message = "Amount K2,000 sent to +265777123456. Ref: ATL-TEST-001";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.recipient).toBe("265777123456");
    });

    it("should handle comma-separated amounts", async () => {
      const message =
        "Amount K1,234,567.89 sent to 0888123456. Ref: ATL-BIG-001";

      const result = await smsParserService.parse(message);

      expect(result?.amount).toBe(1234567.89);
    });

    it("should return null for invalid SMS", async () => {
      const message = "This is not a payment SMS";

      const result = await smsParserService.parse(message);

      expect(result).toBeNull();
    });

    it("should return null for empty message", async () => {
      const result = await smsParserService.parse("");

      expect(result).toBeNull();
    });
  });

  describe("parseTNMSMS", () => {
    it("should parse successful TNM Mpamba SMS", async () => {
      const message =
        "Mpamba success. You have sent K1,000 to 0888123456. Ref: TXN-12345";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.provider).toBe("MPAMBA");
      expect(result?.reference).toBe("TXN-12345");
      expect(result?.amount).toBe(1000);
      expect(result?.status).toBe("SUCCESS");
    });

    it("should parse failed TNM Mpamba SMS", async () => {
      const message =
        "Mpamba transaction failed. Amount K500. Ref: TXN-67890. Reason: Invalid number";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.status).toBe("FAILED");
      expect(result?.reference).toBe("TXN-67890");
    });

    it("should normalize phone numbers in TNM SMS", async () => {
      const message =
        "Mpamba success. You have sent K500 to 0777888888. Ref: TXN-001";

      const result = await smsParserService.parse(message);

      expect(result?.recipient).toBe("265777888888");
    });
  });

  describe("isLikelyPaymentSMS", () => {
    it("should identify payment SMS", () => {
      const message =
        "Amount K1,000 sent to 0888123456. Ref: ATL-001. Thank you.";

      const result = smsParserService.isLikelyPaymentSMS(message);

      expect(result).toBe(true);
    });

    it("should reject non-payment SMS", () => {
      const message = "Hello, how are you today?";

      const result = smsParserService.isLikelyPaymentSMS(message);

      expect(result).toBe(false);
    });
  });

  describe("extractReference", () => {
    it("should extract reference from Airtel SMS", () => {
      const message = "Amount K1,000 sent to 0888123456. Ref: ATL-JAN-12345";

      const result = smsParserService.extractReference(message);

      expect(result).toBe("ATL-JAN-12345");
    });

    it("should extract reference from TNM SMS", () => {
      const message = "Mpamba success. Sent K500. Ref: TXN-67890";

      const result = smsParserService.extractReference(message);

      expect(result).toBe("TXN-67890");
    });

    it("should return null if no reference found", () => {
      const message = "This is some random message";

      const result = smsParserService.extractReference(message);

      expect(result).toBeNull();
    });
  });

  describe("extractAmount", () => {
    it("should extract amount in K format", () => {
      const message = "Amount K1,234.56 sent to 0888123456";

      const result = smsParserService.extractAmount(message);

      expect(result).toBe(1234.56);
    });

    it("should extract amount in Ksh format", () => {
      const message = "You have sent Ksh 5,000 to 0777123456";

      const result = smsParserService.extractAmount(message);

      expect(result).toBe(5000);
    });

    it("should return null if no amount found", () => {
      const message = "This message has no amount";

      const result = smsParserService.extractAmount(message);

      expect(result).toBeNull();
    });
  });

  describe("Edge cases", () => {
    it("should handle whitespace", async () => {
      const message = "  Amount K1,000 sent to 0888123456. Ref: ATL-001.  ";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.amount).toBe(1000);
    });

    it("should handle mixed case", async () => {
      const message =
        "AMOUNT K1,000 SENT TO 0888123456. REF: ATL-001. THANK YOU.";

      const result = await smsParserService.parse(message);

      expect(result).not.toBeNull();
      expect(result?.amount).toBe(1000);
    });

    it("should handle decimal amounts", async () => {
      const message = "Amount K1000.50 sent to 0888123456. Ref: ATL-001";

      const result = await smsParserService.parse(message);

      expect(result?.amount).toBe(1000.5);
    });
  });
});
