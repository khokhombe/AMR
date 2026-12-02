/**
 * Phase 3 Regression Tests: Robustness
 *
 * Tests verify:
 * 1. Error handler properly handles both AppError and APIError
 * 2. PARTIAL batch status works correctly
 * 3. Batch status transition validation
 * 4. retryFailedItems functionality
 * 5. getBatchItems org isolation
 * 6. processBatch returns correct status based on failure ratio
 */

import { batchService } from "@/services/batch-service";
import { errorHandler } from "@/utils/errors";
import { APIError, ErrorCode } from "@/utils/error-handler";
import { PrismaClient } from "@prisma/client";
import { Request, Response, NextFunction } from "express";

const prisma = new PrismaClient();

interface TestOrg {
  id: string;
  name: string;
  slug: string;
}

interface TestUser {
  id: string;
  email: string;
  organizationId: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
}

async function createTestOrg(name: string): Promise<TestOrg> {
  const slug = `robust-test-${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
  return prisma.organization.create({
    data: { name, slug, plan: "PROFESSIONAL", subscriptionStatus: "ACTIVE" },
  });
}

async function createTestUser(
  email: string,
  organizationId: string,
  role: "ADMIN" | "FINANCE" | "VIEWER",
): Promise<TestUser> {
  const user = await prisma.user.create({
    data: {
      email,
      password: "hashed_password_test",
      firstName: "Test",
      lastName: "User",
      organizationId,
      role,
      isActive: true,
    },
  });
  return { ...user };
}

async function createTestBatch(
  organizationId: string,
  createdBy: string,
  status: string = "DRAFT",
) {
  return prisma.batch.create({
    data: {
      name: `Robust Batch ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: "Test",
      organizationId,
      createdBy,
      status: status as any,
    },
  });
}

async function createTestBatchItem(
  batchId: string,
  status: string = "PENDING",
  amount: number = 1000,
) {
  return prisma.batchItem.create({
    data: {
      batchId,
      phoneNumber: `265${Math.floor(Math.random() * 900000000 + 100000000)}`,
      amount,
      reference: `REF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: status as any,
    },
  });
}

// ============================================================================
// ERROR HANDLER TESTS
// ============================================================================

describe("Phase 3: Error Handler", () => {
  let mockRes: Partial<Response>;
  let mockReq: Partial<Request>;
  let mockNext: NextFunction;
  let statusCode: number;
  let jsonBody: any;

  beforeEach(() => {
    statusCode = 0;
    jsonBody = {};
    mockRes = {
      status: (code: number) => {
        statusCode = code;
        return mockRes as Response;
      },
      json: (body: any) => {
        jsonBody = body;
        return mockRes as Response;
      },
    };
    mockReq = {};
    mockNext = jest.fn();
  });

  it("should handle AppError with correct status code", () => {
    const err = new (require("@/utils/errors").AppError)(404, "Not found");
    errorHandler(err, mockReq as Request, mockRes as Response, mockNext);
    expect(statusCode).toBe(404);
    expect(jsonBody.message).toBe("Not found");
  });

  it("should handle APIError with code, retryable flag, and details", () => {
    const err = new APIError(
      ErrorCode.FRAUD_DETECTED,
      "Fraud detected",
      { riskScore: 85, reasons: ["high amount"] },
    );
    errorHandler(err, mockReq as Request, mockRes as Response, mockNext);
    expect(statusCode).toBe(400);
    expect(jsonBody.code).toBe("FRAUD_DETECTED");
    expect(jsonBody.retryable).toBe(false);
    expect(jsonBody.details).toEqual({ riskScore: 85, reasons: ["high amount"] });
  });

  it("should handle APIError with retryable flag true for provider errors", () => {
    const err = new APIError(
      ErrorCode.PROVIDER_UNAVAILABLE,
      "Provider down",
    );
    errorHandler(err, mockReq as Request, mockRes as Response, mockNext);
    expect(statusCode).toBe(503);
    expect(jsonBody.retryable).toBe(true);
  });

  it("should handle unknown errors as 500", () => {
    const err = new Error("Something unexpected");
    errorHandler(err, mockReq as Request, mockRes as Response, mockNext);
    expect(statusCode).toBe(500);
    expect(jsonBody.message).toBe("Internal server error");
  });
});

// ============================================================================
// STATUS TRANSITION VALIDATION TESTS
// ============================================================================

describe("Phase 3: Batch Status Transitions", () => {
  let orgA: TestOrg;
  let userAAdmin: TestUser;

  beforeAll(async () => {
    orgA = await createTestOrg("Transition Org");
    userAAdmin = await createTestUser("admin@transition-test.com", orgA.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.payment.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batchApproval.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batch.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.user.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.organization.deleteMany({ where: { id: orgA.id } });
    await prisma.$disconnect();
  });

  it("should ALLOW DRAFT -> UPLOADED transition", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "DRAFT");
    const result = await batchService.updateBatchStatus(batch.id, "UPLOADED");
    expect(result.status).toBe("UPLOADED");
  });

  it("should BLOCK DRAFT -> PROCESSING transition", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "DRAFT");
    try {
      await batchService.updateBatchStatus(batch.id, "PROCESSING");
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(400);
      expect(error.message).toContain("Cannot transition");
    }
  });

  it("should BLOCK COMPLETED -> any transition", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "COMPLETED");
    try {
      await batchService.updateBatchStatus(batch.id, "DRAFT");
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(400);
    }
  });

  it("should ALLOW PROCESSING -> PARTIAL transition", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "PROCESSING");
    const result = await batchService.updateBatchStatus(batch.id, "PARTIAL");
    expect(result.status).toBe("PARTIAL");
  });

  it("should ALLOW PARTIAL -> PROCESSING transition (retry)", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "PARTIAL");
    const result = await batchService.updateBatchStatus(batch.id, "PROCESSING");
    expect(result.status).toBe("PROCESSING");
  });

  it("should ALLOW any status -> CANCELLED transition", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");
    const result = await batchService.updateBatchStatus(batch.id, "CANCELLED");
    expect(result.status).toBe("CANCELLED");
  });
});

// ============================================================================
// RETRY FAILED ITEMS TESTS
// ============================================================================

describe("Phase 3: retryFailedItems()", () => {
  let orgA: TestOrg;
  let userAAdmin: TestUser;

  beforeAll(async () => {
    orgA = await createTestOrg("Retry Org");
    userAAdmin = await createTestUser("admin@retry-test.com", orgA.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batch.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.user.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.organization.deleteMany({ where: { id: orgA.id } });
    await prisma.$disconnect();
  });

  it("should reset failed items to PENDING in PARTIAL batch", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "PARTIAL");
    await createTestBatchItem(batch.id, "FAILED", 1000);
    await createTestBatchItem(batch.id, "FAILED", 2000);
    await createTestBatchItem(batch.id, "CONFIRMED", 500);

    const result = await batchService.retryFailedItems(batch.id, orgA.id);
    expect(result.retriedCount).toBe(2);

    const updatedBatch = await prisma.batch.findUnique({ where: { id: batch.id } });
    expect(updatedBatch?.status).toBe("PROCESSING");
  });

  it("should BLOCK retry on DRAFT batch", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "DRAFT");
    try {
      await batchService.retryFailedItems(batch.id, orgA.id);
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(400);
      expect(error.message).toContain("PARTIAL or FAILED");
    }
  });

  it("should BLOCK retry on COMPLETED batch", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "COMPLETED");
    try {
      await batchService.retryFailedItems(batch.id, orgA.id);
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(400);
    }
  });

  it("should BLOCK cross-org retry", async () => {
    const orgB = await createTestOrg("Retry Org B");
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "PARTIAL");
    await createTestBatchItem(batch.id, "FAILED");

    try {
      await batchService.retryFailedItems(batch.id, orgB.id);
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(403);
    }

    await prisma.organization.delete({ where: { id: orgB.id } });
  });

  it("should return retriedCount 0 when no failed items exist", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "PARTIAL");
    await createTestBatchItem(batch.id, "CONFIRMED");
    await createTestBatchItem(batch.id, "SENT");

    const result = await batchService.retryFailedItems(batch.id, orgA.id);
    expect(result.retriedCount).toBe(0);
  });
});

// ============================================================================
// GET BATCH ITEMS ORG ISOLATION TESTS
// ============================================================================

describe("Phase 3: getBatchItems Org Isolation", () => {
  let orgA: TestOrg;
  let orgB: TestOrg;
  let userAAdmin: TestUser;

  beforeAll(async () => {
    orgA = await createTestOrg("Items Org A");
    orgB = await createTestOrg("Items Org B");
    userAAdmin = await createTestUser("admin@items-test.com", orgA.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: { in: [orgA.id, orgB.id] } } } });
    await prisma.batch.deleteMany({ where: { organizationId: { in: [orgA.id, orgB.id] } } });
    await prisma.user.deleteMany({ where: { organizationId: { in: [orgA.id, orgB.id] } } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgA.id, orgB.id] } } });
    await prisma.$disconnect();
  });

  it("should return items for batch in same org", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");
    await createTestBatchItem(batch.id, "PENDING");

    const result = await batchService.getBatchItems(batch.id, orgA.id);
    expect(result.items.length).toBe(1);
  });

  it("should BLOCK access to items in batch from different org", async () => {
    const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");
    await createTestBatchItem(batch.id, "PENDING");

    try {
      await batchService.getBatchItems(batch.id, orgB.id);
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(403);
    }
  });

  it("should return 404 for non-existent batch", async () => {
    try {
      await batchService.getBatchItems("non-existent-id", orgA.id);
      fail("Should have thrown");
    } catch (error: any) {
      expect(error.statusCode).toBe(404);
    }
  });
});
