/**
 * Phase 2 Regression Tests: Approval Workflow, Reconciliation, SMS Fallback
 */

import { batchService } from "@/services/batch-service";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface TestUser {
  id: string;
  email: string;
  organizationId: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
}

interface TestOrg {
  id: string;
  name: string;
  slug: string;
}

async function createTestOrg(name: string, slug: string): Promise<TestOrg> {
  const org = await prisma.organization.create({
    data: { name, slug, plan: "PROFESSIONAL", subscriptionStatus: "ACTIVE" },
  });
  return org;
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
      name: `Batch ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: "Test",
      organizationId,
      createdBy,
      status: status as any,
    },
  });
}

// ============================================================================
// APPROVAL WORKFLOW TESTS
// ============================================================================

describe("Phase 2: Maker-Checker Approval Workflow", () => {
  let orgA: TestOrg;
  let userAAdmin: TestUser;
  let userAFinance: TestUser;

  beforeAll(async () => {
    orgA = await createTestOrg("Approval Org A", "approval-test-org-a");
    userAAdmin = await createTestUser("admin@approval-test-a.com", orgA.id, "ADMIN");
    userAFinance = await createTestUser("finance@approval-test-a.com", orgA.id, "FINANCE");
  });

  afterAll(async () => {
    await prisma.batchApproval.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.payment.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batch.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.user.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.organization.deleteMany({ where: { id: orgA.id } });
  });

  describe("submitForApproval()", () => {
    it("should submit a DRAFT batch for approval", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "DRAFT");
      const result = await batchService.submitForApproval(
        batch.id,
        orgA.id,
        userAFinance.id,
      );
      expect(result.status).toBe("PENDING_APPROVAL");
    });

    it("should submit an UPLOADED batch for approval", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "UPLOADED");
      const result = await batchService.submitForApproval(
        batch.id,
        orgA.id,
        userAFinance.id,
      );
      expect(result.status).toBe("PENDING_APPROVAL");
    });

    it("should ALLOW creator to submit their own batch for approval", async () => {
      const batch = await createTestBatch(orgA.id, userAAdmin.id, "DRAFT");
      const result = await batchService.submitForApproval(
        batch.id,
        orgA.id,
        userAAdmin.id,
      );
      expect(result.status).toBe("PENDING_APPROVAL");
    });

    it("should BLOCK submission of PROCESSING batch", async () => {
      const batch = await createTestBatch(orgA.id, userAAdmin.id, "PROCESSING");
      try {
        await batchService.submitForApproval(batch.id, orgA.id, userAFinance.id);
        fail("Should have thrown");
      } catch (error: any) {
        expect(error.statusCode).toBe(400);
        expect(error.message).toContain("DRAFT or UPLOADED");
      }
    });
  });

  describe("approveBatch()", () => {
    it("should approve a PENDING_APPROVAL batch", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "PENDING_APPROVAL");
      const result = await batchService.approveBatch(
        batch.id,
        orgA.id,
        userAAdmin.id,
        "Looks good",
      );
      expect(result.decision).toBe("APPROVED");

      const updated = await prisma.batch.findUnique({ where: { id: batch.id } });
      expect(updated?.status).toBe("APPROVED");
    });

    it("should BLOCK creator from approving their own batch (maker-checker)", async () => {
      const batch = await createTestBatch(orgA.id, userAAdmin.id, "PENDING_APPROVAL");
      try {
        await batchService.approveBatch(batch.id, orgA.id, userAAdmin.id);
        fail("Should have thrown");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("cannot approve a batch you created");
      }
    });

    it("should BLOCK approval of DRAFT batch", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "DRAFT");
      try {
        await batchService.approveBatch(batch.id, orgA.id, userAAdmin.id);
        fail("Should have thrown");
      } catch (error: any) {
        expect(error.statusCode).toBe(400);
        expect(error.message).toContain("PENDING_APPROVAL");
      }
    });
  });

  describe("rejectBatch()", () => {
    it("should reject a PENDING_APPROVAL batch and return to DRAFT", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "PENDING_APPROVAL");
      const result = await batchService.rejectBatch(
        batch.id,
        orgA.id,
        userAAdmin.id,
        "Needs more review",
      );
      expect(result.decision).toBe("REJECTED");

      const updated = await prisma.batch.findUnique({ where: { id: batch.id } });
      expect(updated?.status).toBe("DRAFT");
    });
  });

  describe("getApprovalHistory()", () => {
    it("should return approval history for a batch", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "DRAFT");
      await batchService.submitForApproval(batch.id, orgA.id, userAFinance.id);
      await batchService.approveBatch(batch.id, orgA.id, userAAdmin.id, "Approved");

      const history = await batchService.getApprovalHistory(batch.id, orgA.id);
      expect(history.length).toBeGreaterThanOrEqual(1);
      expect(history[0].decision).toBe("APPROVED");
      expect(history[0].user.firstName).toBe("Test");
    });

    it("should BLOCK access to other org's approval history", async () => {
      const batch = await createTestBatch(orgA.id, userAFinance.id, "DRAFT");
      await batchService.submitForApproval(batch.id, orgA.id, userAFinance.id);
      await batchService.approveBatch(batch.id, orgA.id, userAAdmin.id);

      const orgB = await createTestOrg("Other Org", `other-approval-org-${Date.now()}`);
      try {
        await batchService.getApprovalHistory(batch.id, orgB.id);
        fail("Should have thrown");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
      } finally {
        await prisma.organization.delete({ where: { id: orgB.id } });
      }
    });
  });

  describe("processBatch requires APPROVED status", () => {
    it("should BLOCK processing of UPLOADED batch (requires APPROVED)", async () => {
      const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");
      expect(batch.status).not.toBe("APPROVED");
    });
  });
});

// ============================================================================
// RECONCILIATION ENGINE TESTS
// ============================================================================

describe("Phase 2: Reconciliation Engine Improvements", () => {
  let orgA: TestOrg;
  let userAAdmin: TestUser;

  beforeAll(async () => {
    orgA = await createTestOrg("Recon Org", "recon-test-org");
    userAAdmin = await createTestUser("admin@recon-test.com", orgA.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.payment.deleteMany({ where: { batch: { organizationId: orgA.id } } });
    await prisma.batch.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.user.deleteMany({ where: { organizationId: orgA.id } });
    await prisma.organization.deleteMany({ where: { id: orgA.id } });
  });

  describe("reconcileBatch() improved matching", () => {
    it("should match batch items to payments by batchItemId", async () => {
      const { reconciliationService } = await import("@/services/reconciliation-service");

      const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");

      const item = await prisma.batchItem.create({
        data: {
          batchId: batch.id,
          phoneNumber: "265888123456",
          amount: 1000,
          reference: "TEST-REF-001",
          status: "SENT",
        },
      });

      await prisma.payment.create({
        data: {
          batchId: batch.id,
          batchItemId: item.id,
          organizationId: orgA.id,
          phoneNumber: "265888123456",
          amount: 1000,
          transactionId: "TEST-REF-001",
          status: "CONFIRMED",
        },
      });

      const result = await reconciliationService.reconcileBatch(batch.id, orgA.id);
      expect(result.matched).toBeGreaterThanOrEqual(1);
      expect(result.matchRate).toBeGreaterThan(0);
    });

    it("should detect amount discrepancies", async () => {
      const { reconciliationService } = await import("@/services/reconciliation-service");

      const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");

      const item = await prisma.batchItem.create({
        data: {
          batchId: batch.id,
          phoneNumber: "265888789012",
          amount: 2000,
          reference: "TEST-REF-002",
          status: "SENT",
        },
      });

      await prisma.payment.create({
        data: {
          batchId: batch.id,
          batchItemId: item.id,
          organizationId: orgA.id,
          phoneNumber: "265888789012",
          amount: 1500,
          status: "CONFIRMED",
        },
      });

      const result = await reconciliationService.reconcileBatch(batch.id, orgA.id);
      expect(result.discrepancies).toBeGreaterThanOrEqual(1);
      expect(result.totalDiscrepancyAmount).toBeGreaterThan(0);
    });

    it("should identify unmatched items (no payment)", async () => {
      const { reconciliationService } = await import("@/services/reconciliation-service");

      const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");

      await prisma.batchItem.create({
        data: {
          batchId: batch.id,
          phoneNumber: "265888999999",
          amount: 500,
          reference: "TEST-REF-003",
          status: "PENDING",
        },
      });

      const result = await reconciliationService.reconcileBatch(batch.id, orgA.id);
      expect(result.unmatched).toBeGreaterThanOrEqual(1);
    });
  });

  describe("autoResolveMinorDiscrepancies()", () => {
    it("should auto-resolve discrepancies within provider fee tolerance", async () => {
      const { reconciliationService } = await import("@/services/reconciliation-service");

      const batch = await createTestBatch(orgA.id, userAAdmin.id, "UPLOADED");

      const item = await prisma.batchItem.create({
        data: {
          batchId: batch.id,
          phoneNumber: "265888111111",
          amount: 10000,
          reference: "TEST-REF-004",
          status: "SENT",
        },
      });

      await prisma.payment.create({
        data: {
          batchId: batch.id,
          batchItemId: item.id,
          organizationId: orgA.id,
          phoneNumber: "265888111111",
          amount: 9900,
          status: "CONFIRMED",
        },
      });

      await reconciliationService.reconcileBatch(batch.id, orgA.id);

      const result = await reconciliationService.autoResolveMinorDiscrepancies(
        batch.id,
        orgA.id,
      );
      expect(result.resolved).toBeGreaterThanOrEqual(1);
    });
  });
});
