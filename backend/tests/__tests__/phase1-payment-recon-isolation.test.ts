/**
 * Phase 1 Regression Test: Payment & Reconciliation Multi-Tenancy Isolation
 *
 * Tests verify that the critical security fixes are working for:
 * 1. Payment service org isolation
 * 2. Reconciliation service org isolation
 * 3. Batch deleteBatch and getBatchStats org isolation
 */

import { batchService } from "@/services/batch-service";
import { paymentService } from "@/services/payment-service";
import { reconciliationService } from "@/services/reconciliation-service";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ============================================================================
// TEST SETUP & HELPERS
// ============================================================================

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

let orgA: TestOrg;
let orgB: TestOrg;
let userAAdmin: TestUser;
let userBAdmin: TestUser;

async function createTestOrg(name: string, slug: string): Promise<TestOrg> {
  const org = await prisma.organization.create({
    data: {
      name,
      slug,
      plan: "PROFESSIONAL",
      subscriptionStatus: "ACTIVE",
    },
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
  name: string = "Test Batch",
  status: string = "DRAFT",
) {
  return prisma.batch.create({
    data: {
      name,
      description: "Test batch for regression testing",
      organizationId,
      createdBy,
      status: status as any,
    },
  });
}

async function createTestBatchItem(batchId: string, amount: number = 1000) {
  return prisma.batchItem.create({
    data: {
      batchId,
      phoneNumber: "265888123456",
      amount,
      reference: `ref-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      status: "PENDING",
    },
  });
}

async function createTestPayment(
  batchId: string,
  batchItemId: string,
  organizationId: string,
  amount: number = 1000,
) {
  return prisma.payment.create({
    data: {
      batchId,
      batchItemId,
      organizationId,
      phoneNumber: "265888123456",
      amount,
      status: "SENT",
      sentAt: new Date(),
    },
  });
}

// ============================================================================
// TESTS
// ============================================================================

describe("Phase 1: Payment Service Multi-Tenancy Isolation", () => {
  beforeAll(async () => {
    orgA = await createTestOrg("Payment Org A", "payment-org-a");
    orgB = await createTestOrg("Payment Org B", "payment-org-b");
    userAAdmin = await createTestUser("admin@payment-a.com", orgA.id, "ADMIN");
    userBAdmin = await createTestUser("admin@payment-b.com", orgB.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({});
    await prisma.batchItem.deleteMany({});
    await prisma.batch.deleteMany({});
    await prisma.user.deleteMany({
      where: { organizationId: { in: [orgA.id, orgB.id] } },
    });
    await prisma.organization.deleteMany({
      where: { id: { in: [orgA.id, orgB.id] } },
    });
    await prisma.$disconnect();
  });

  // =======================================================================
  // TEST 1: getPayment() org isolation
  // =======================================================================

  describe("getPayment() org isolation", () => {
    let paymentA: any;
    let paymentB: any;
    let batchA: any;
    let batchB: any;
    let itemA: any;
    let itemB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Payment Test A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Payment Test B");
      itemA = await createTestBatchItem(batchA.id);
      itemB = await createTestBatchItem(batchB.id);
      paymentA = await createTestPayment(batchA.id, itemA.id, orgA.id);
      paymentB = await createTestPayment(batchB.id, itemB.id, orgB.id);
    });

    afterEach(async () => {
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to get Org A's payment", async () => {
      const payment = await paymentService.getPayment(paymentA.id, orgA.id);
      expect(payment).toBeDefined();
      expect(payment.id).toBe(paymentA.id);
    });

    it("Org A user should NOT be able to get Org B's payment (403)", async () => {
      try {
        await paymentService.getPayment(paymentB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });

    it("Org B user should NOT be able to get Org A's payment (403)", async () => {
      try {
        await paymentService.getPayment(paymentA.id, orgB.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 2: getBatchPayments() org isolation
  // =======================================================================

  describe("getBatchPayments() org isolation", () => {
    let batchA: any;
    let batchB: any;
    let itemA: any;
    let itemB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "BatchPayments A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "BatchPayments B");
      itemA = await createTestBatchItem(batchA.id);
      itemB = await createTestBatchItem(batchB.id);
      await createTestPayment(batchA.id, itemA.id, orgA.id);
      await createTestPayment(batchB.id, itemB.id, orgB.id);
    });

    afterEach(async () => {
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should only see payments from Org A batches", async () => {
      const result = await paymentService.getBatchPayments(batchA.id, orgA.id);
      expect(result.payments).toBeDefined();
      expect(result.payments.length).toBeGreaterThanOrEqual(1);
    });

    it("Org A user should NOT be able to list payments from Org B batch (403)", async () => {
      try {
        await paymentService.getBatchPayments(batchB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 3: confirmPayment() org isolation
  // =======================================================================

  describe("confirmPayment() org isolation", () => {
    let paymentA: any;
    let paymentB: any;
    let batchA: any;
    let batchB: any;
    let itemA: any;
    let itemB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Confirm A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Confirm B");
      itemA = await createTestBatchItem(batchA.id);
      itemB = await createTestBatchItem(batchB.id);
      paymentA = await createTestPayment(batchA.id, itemA.id, orgA.id);
      paymentB = await createTestPayment(batchB.id, itemB.id, orgB.id);
    });

    afterEach(async () => {
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to confirm Org A's payment", async () => {
      const result = await paymentService.confirmPayment(paymentA.id, orgA.id);
      expect(result).toBeDefined();
      expect(result.status).toBe("CONFIRMED");
    });

    it("Org A user should NOT be able to confirm Org B's payment (403)", async () => {
      try {
        await paymentService.confirmPayment(paymentB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 4: retrySMS() org isolation
  // =======================================================================

  describe("retrySMS() org isolation", () => {
    let paymentA: any;
    let paymentB: any;
    let batchA: any;
    let batchB: any;
    let itemA: any;
    let itemB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "RetrySMS A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "RetrySMS B");
      itemA = await createTestBatchItem(batchA.id);
      itemB = await createTestBatchItem(batchB.id);
      paymentA = await createTestPayment(batchA.id, itemA.id, orgA.id);
      paymentB = await createTestPayment(batchB.id, itemB.id, orgB.id);
    });

    afterEach(async () => {
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should NOT be able to retry SMS for Org B's payment (403)", async () => {
      try {
        await paymentService.retrySMS(paymentB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });
});

describe("Phase 1: Reconciliation Service Multi-Tenancy Isolation", () => {
  beforeAll(async () => {
    orgA = await createTestOrg("Recon Org A", "recon-org-a");
    orgB = await createTestOrg("Recon Org B", "recon-org-b");
    userAAdmin = await createTestUser("admin@recon-a.com", orgA.id, "ADMIN");
    userBAdmin = await createTestUser("admin@recon-b.com", orgB.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({ where: { batch: { organizationId: { in: [orgA.id, orgB.id] } } } });
    await prisma.payment.deleteMany({ where: { batch: { organizationId: { in: [orgA.id, orgB.id] } } } });
    await prisma.batch.deleteMany({ where: { organizationId: { in: [orgA.id, orgB.id] } } });
    await prisma.user.deleteMany({
      where: { organizationId: { in: [orgA.id, orgB.id] } },
    });
    await prisma.organization.deleteMany({
      where: { id: { in: [orgA.id, orgB.id] } },
    });
    await prisma.$disconnect();
  });

  // =======================================================================
  // TEST 5: reconcileBatch() org isolation
  // =======================================================================

  describe("reconcileBatch() org isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Recon Batch A", "UPLOADED");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Recon Batch B", "UPLOADED");
    });

    afterEach(async () => {
      await prisma.reconciliation.deleteMany({});
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to reconcile Org A's batch", async () => {
      const item = await createTestBatchItem(batchA.id);
      const result = await reconciliationService.reconcileBatch(
        batchA.id,
        orgA.id,
      );
      expect(result).toBeDefined();
      expect(result.unmatched).toBeGreaterThanOrEqual(1);
    });

    it("Org A user should NOT be able to reconcile Org B's batch (403)", async () => {
      try {
        await reconciliationService.reconcileBatch(batchB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });

    it("Org B user should NOT be able to reconcile Org A's batch (403)", async () => {
      try {
        await reconciliationService.reconcileBatch(batchA.id, orgB.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 6: getReconciliationDetails() org isolation
  // =======================================================================

  describe("getReconciliationDetails() org isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Details A", "UPLOADED");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Details B", "UPLOADED");
      const itemA = await createTestBatchItem(batchA.id);
      await reconciliationService.reconcileBatch(batchA.id, orgA.id);
    });

    afterEach(async () => {
      await prisma.reconciliation.deleteMany({});
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to get reconciliation details for Org A batch", async () => {
      const result = await reconciliationService.getReconciliationDetails(
        batchA.id,
        orgA.id,
      );
      expect(result).toBeDefined();
      expect(result.summary).toBeDefined();
    });

    it("Org A user should NOT be able to get reconciliation details for Org B batch (403)", async () => {
      try {
        await reconciliationService.getReconciliationDetails(
          batchB.id,
          orgA.id,
        );
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 7: getUnresolvedDiscrepancies() org isolation
  // =======================================================================

  describe("getUnresolvedDiscrepancies() org isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Disc A", "UPLOADED");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Disc B", "UPLOADED");
    });

    afterEach(async () => {
      await prisma.reconciliation.deleteMany({});
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should only see discrepancies from Org A batches when no batchId specified", async () => {
      const result = await reconciliationService.getUnresolvedDiscrepancies(
        orgA.id,
      );
      expect(result).toBeDefined();
      expect(result.discrepancies).toBeDefined();
      // All discrepancies should be from Org A batches
      for (const disc of result.discrepancies) {
        expect(disc.batchItem.batch.organizationId).toBe(orgA.id);
      }
    });

    it("Org A user should NOT be able to get discrepancies for Org B batch (403)", async () => {
      try {
        await reconciliationService.getUnresolvedDiscrepancies(
          orgA.id,
          batchB.id,
        );
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 8: resolveDiscrepancy() org isolation
  // =======================================================================

  describe("resolveDiscrepancy() org isolation", () => {
    let batchA: any;
    let batchB: any;
    let reconciliationA: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Resolve A", "UPLOADED");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Resolve B", "UPLOADED");

      // Create a batch item with different amount to create discrepancy
      const itemA = await prisma.batchItem.create({
        data: {
          batchId: batchA.id,
          phoneNumber: "265888123456",
          amount: 1000,
          reference: `disc-${Date.now()}-a`,
          status: "PENDING",
        },
      });

      const paymentA = await createTestPayment(batchA.id, itemA.id, orgA.id, 500);

      // Reconcile to create discrepancy
      await reconciliationService.reconcileBatch(batchA.id, orgA.id);

      // Get the reconciliation record
      const reconDetails = await reconciliationService.getReconciliationDetails(
        batchA.id,
        orgA.id,
      );
      reconciliationA = reconDetails.details[0];
    });

    afterEach(async () => {
      await prisma.reconciliation.deleteMany({});
      await prisma.payment.deleteMany({});
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to resolve Org A's discrepancy", async () => {
      if (reconciliationA) {
        const result = await reconciliationService.resolveDiscrepancy(
          reconciliationA.id,
          "Resolved by Org A",
          orgA.id,
        );
        expect(result).toBeDefined();
        expect(result.resolvedAt).toBeDefined();
      }
    });

    it("Org A user should NOT be able to resolve Org B's discrepancy (403)", async () => {
      // Create a discrepancy in Org B
      const itemB = await prisma.batchItem.create({
        data: {
          batchId: batchB.id,
          phoneNumber: "265888789012",
          amount: 2000,
          reference: `disc-${Date.now()}-b`,
          status: "PENDING",
        },
      });

      const paymentB = await createTestPayment(
        batchB.id,
        itemB.id,
        orgB.id,
        1000,
      );

      await reconciliationService.reconcileBatch(batchB.id, orgB.id);

      const reconDetailsB = await reconciliationService.getReconciliationDetails(
        batchB.id,
        orgB.id,
      );

      if (reconDetailsB.details.length > 0) {
        const discrepancyB = reconDetailsB.details[0];
        try {
          await reconciliationService.resolveDiscrepancy(
            discrepancyB.id,
            "Org A trying to resolve",
            orgA.id,
          );
          fail("Should have thrown 403");
        } catch (error: any) {
          expect(error.statusCode).toBe(403);
          expect(error.message).toContain("do not have access");
        }
      }
    });
  });
});

describe("Phase 1: Batch Service - deleteBatch & getBatchStats Org Isolation", () => {
  beforeAll(async () => {
    orgA = await createTestOrg("BatchOps Org A", "batchops-org-a");
    orgB = await createTestOrg("BatchOps Org B", "batchops-org-b");
    userAAdmin = await createTestUser("admin@batchops-a.com", orgA.id, "ADMIN");
    userBAdmin = await createTestUser("admin@batchops-b.com", orgB.id, "ADMIN");
  });

  afterAll(async () => {
    await prisma.batchItem.deleteMany({});
    await prisma.batch.deleteMany({});
    await prisma.user.deleteMany({
      where: { organizationId: { in: [orgA.id, orgB.id] } },
    });
    await prisma.organization.deleteMany({
      where: { id: { in: [orgA.id, orgB.id] } },
    });
    await prisma.$disconnect();
  });

  // =======================================================================
  // TEST 9: deleteBatch() org isolation
  // =======================================================================

  describe("deleteBatch() org isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Delete A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Delete B");
    });

    afterEach(async () => {
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to delete Org A's DRAFT batch", async () => {
      await batchService.deleteBatch(batchA.id, orgA.id);
      const deleted = await prisma.batch.findUnique({
        where: { id: batchA.id },
      });
      expect(deleted).toBeNull();
    });

    it("Org A user should NOT be able to delete Org B's batch (403)", async () => {
      try {
        await batchService.deleteBatch(batchB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });

    it("Org B user should NOT be able to delete Org A's batch (403)", async () => {
      try {
        await batchService.deleteBatch(batchA.id, orgB.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 10: getBatchStats() org isolation
  // =======================================================================

  describe("getBatchStats() org isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Stats A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Stats B");
      await createTestBatchItem(batchA.id);
      await createTestBatchItem(batchB.id);
    });

    afterEach(async () => {
      await prisma.batchItem.deleteMany({});
      await prisma.batch.deleteMany({});
    });

    it("Org A user should be able to get stats for Org A's batch", async () => {
      const stats = await batchService.getBatchStats(batchA.id, orgA.id);
      expect(stats).toBeDefined();
      expect(stats.id).toBe(batchA.id);
    });

    it("Org A user should NOT be able to get stats for Org B's batch (403)", async () => {
      try {
        await batchService.getBatchStats(batchB.id, orgA.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });

    it("Org B user should NOT be able to get stats for Org A's batch (403)", async () => {
      try {
        await batchService.getBatchStats(batchA.id, orgB.id);
        fail("Should have thrown 403");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });
});

/**
 * Summary of regression tests:
 *
 * ✅ Payment Service Org Isolation:
 *   - getPayment() enforces organizationId match (403 on mismatch)
 *   - getBatchPayments() verifies batch belongs to user's org
 *   - confirmPayment() verifies payment belongs to user's org
 *   - retrySMS() verifies payment belongs to user's org
 *
 * ✅ Reconciliation Service Org Isolation:
 *   - reconcileBatch() enforces organizationId match (403 on mismatch)
 *   - getReconciliationDetails() verifies batch belongs to user's org
 *   - getUnresolvedDiscrepancies() filters by org-owned batches
 *   - resolveDiscrepancy() verifies reconciliation belongs to user's org
 *
 * ✅ Batch Service deleteBatch & getBatchStats:
 *   - deleteBatch() enforces organizationId match (403 on mismatch)
 *   - getBatchStats() enforces organizationId match (403 on mismatch)
 */
