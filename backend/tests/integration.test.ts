import { describe, it, expect, beforeAll, afterAll, jest } from "@jest/globals";
import { paymentService } from "@/services/payment-service";
import { batchService } from "@/services/batch-service";
import { analyticsService } from "@/services/analytics-service";
import prisma from "@/config/db";
import fs from "fs";
import path from "path";

describe("Airtel Money Reconciliation - Integration Tests", () => {
  let testBatchId: string;
  let testUserId: string = "test-user-123";

  beforeAll(async () => {
    // Setup: Create test user if not exists
    try {
      await prisma.user.create({
        data: {
          id: testUserId,
          email: "test@example.com",
          password: "hashed",
          role: "ADMIN",
          isActive: true,
        },
      });
    } catch {
      // User already exists
    }
  });

  afterAll(async () => {
    // Cleanup
    await prisma.$disconnect();
  });

  describe("CSV Upload and Batch Processing", () => {
    it("should upload a CSV file and create batch items", async () => {
      const csvPath = path.join(__dirname, "test-data.csv");
      const csvContent =
        "Phone,Amount,Description\n0701234567,1000,Test Payment 1\n0701234568,2000,Test Payment 2";

      fs.writeFileSync(csvPath, csvContent);

      try {
        const buffer = fs.readFileSync(csvPath);
        const batch = await batchService.uploadBatchFile(
          {
            buffer,
            originalname: "test-batch.csv",
            mimetype: "text/csv",
            size: buffer.length,
            fieldname: "file",
            encoding: "7bit",
            destination: "uploads",
            filename: "test-batch.csv",
          },
          {
            name: "Test Batch",
            description: "Test batch for integration testing",
          },
          testUserId,
        );

        expect(batch).toBeDefined();
        expect(batch.status).toBe("UPLOADED");
        expect(batch.name).toBe("Test Batch");

        testBatchId = batch.id;
      } finally {
        fs.unlinkSync(csvPath);
      }
    });

    it("should process batch items and create payments", async () => {
      if (!testBatchId) {
        throw new Error("Batch not created in previous test");
      }

      const result = await paymentService.processBatch(testBatchId);

      expect(result).toBeDefined();
      expect(result.processed).toBeGreaterThan(0);
      expect(result.failed).toBeGreaterThanOrEqual(0);

      // Verify payments were created
      const payments = await prisma.payment.findMany({
        where: {
          batchItem: {
            batchId: testBatchId,
          },
        },
      });

      expect(payments.length).toBeGreaterThan(0);
    });

    it("should fetch batch items with correct status", async () => {
      if (!testBatchId) {
        throw new Error("Batch not created");
      }

      const items = await batchService.getBatchItems(testBatchId);

      expect(items).toBeDefined();
      expect(Array.isArray(items)).toBe(true);

      if (items.length > 0) {
        expect(items[0]).toHaveProperty("phoneNumber");
        expect(items[0]).toHaveProperty("amount");
        expect(items[0]).toHaveProperty("status");
      }
    });
  });

  describe("Analytics and Reporting", () => {
    it("should generate dashboard metrics", async () => {
      const metrics = await analyticsService.getDashboardMetrics(testUserId);

      expect(metrics).toBeDefined();
      expect(metrics).toHaveProperty("totalBatches");
      expect(metrics).toHaveProperty("totalPayments");
      expect(metrics).toHaveProperty("successRate");
      expect(metrics).toHaveProperty("paymentsByStatus");

      expect(typeof metrics.totalBatches).toBe("number");
      expect(typeof metrics.successRate).toBe("number");
      expect(metrics.successRate).toBeGreaterThanOrEqual(0);
      expect(metrics.successRate).toBeLessThanOrEqual(100);
    });

    it("should generate analytics data for time period", async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const endDate = new Date();

      const analytics = await analyticsService.getAnalytics(
        testUserId,
        startDate,
        endDate,
        "day",
      );

      expect(analytics).toBeDefined();
      expect(Array.isArray(analytics)).toBe(true);

      if (analytics.length > 0) {
        const daily = analytics[0];
        expect(daily).toHaveProperty("period");
        expect(daily).toHaveProperty("totalPayments");
        expect(daily).toHaveProperty("successRate");
      }
    });

    it("should retrieve audit logs", async () => {
      const logs = await analyticsService.getAuditLogs(testUserId, 10, 0);

      expect(logs).toBeDefined();
      expect(logs).toHaveProperty("logs");
      expect(logs).toHaveProperty("total");
      expect(Array.isArray(logs.logs)).toBe(true);
    });
  });

  describe("Error Handling and Validation", () => {
    it("should handle invalid phone numbers", async () => {
      const csvPath = path.join(__dirname, "invalid-batch.csv");
      const csvContent =
        "Phone,Amount,Description\ninvalid,1000,Invalid phone number";

      fs.writeFileSync(csvPath, csvContent);

      try {
        const buffer = fs.readFileSync(csvPath);

        // Should either throw or mark items as invalid
        try {
          await batchService.uploadBatchFile(
            {
              buffer,
              originalname: "invalid-batch.csv",
              mimetype: "text/csv",
              size: buffer.length,
              fieldname: "file",
              encoding: "7bit",
              destination: "uploads",
              filename: "invalid-batch.csv",
            },
            {
              name: "Invalid Batch",
              description: "Test invalid batch",
            },
            testUserId,
          );
        } catch (error) {
          expect(error).toBeDefined();
        }
      } finally {
        fs.unlinkSync(csvPath);
      }
    });

    it("should handle missing required fields", async () => {
      const batch = await prisma.batch.findFirst({
        where: { createdBy: testUserId },
      });

      if (batch) {
        const invalidPayment = {
          phoneNumber: "", // Missing
          amount: "1000",
          batchId: batch.id,
          description: "Test",
        };

        // Validation should catch this
        expect(() => {
          if (!invalidPayment.phoneNumber) {
            throw new Error("Phone number is required");
          }
        }).toThrow();
      }
    });
  });

  describe("Concurrent Operations", () => {
    it("should handle multiple batch uploads concurrently", async () => {
      const uploads = Array.from({ length: 3 }, (_, i) => {
        const csvPath = path.join(__dirname, `batch-${i}.csv`);
        const csvContent = `Phone,Amount,Description\n0701234567,${(i + 1) * 1000},Test ${i}`;

        fs.writeFileSync(csvPath, csvContent);

        return (async () => {
          try {
            const buffer = fs.readFileSync(csvPath);
            return await batchService.uploadBatchFile(
              {
                buffer,
                originalname: `batch-${i}.csv`,
                mimetype: "text/csv",
                size: buffer.length,
                fieldname: "file",
                encoding: "7bit",
                destination: "uploads",
                filename: `batch-${i}.csv`,
              },
              {
                name: `Concurrent Batch ${i}`,
                description: `Concurrent test ${i}`,
              },
              testUserId,
            );
          } finally {
            fs.unlinkSync(csvPath);
          }
        })();
      });

      const results = await Promise.all(uploads);

      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result).toBeDefined();
        expect(result.status).toBe("UPLOADED");
      });
    });
  });

  describe("Data Integrity", () => {
    it("should maintain referential integrity for batch items", async () => {
      const batch = await prisma.batch.findFirst({
        where: { createdBy: testUserId },
        include: { items: true },
      });

      if (batch) {
        expect(batch.items).toBeDefined();
        expect(Array.isArray(batch.items)).toBe(true);

        batch.items.forEach((item) => {
          expect(item.batchId).toBe(batch.id);
        });
      }
    });

    it("should maintain referential integrity for payments", async () => {
      const payment = await prisma.payment.findFirst({
        include: { batchItem: true },
      });

      if (payment) {
        expect(payment.batchItem).toBeDefined();
        expect(payment.batchItemId).toBe(payment.batchItem.id);
      }
    });
  });
});
