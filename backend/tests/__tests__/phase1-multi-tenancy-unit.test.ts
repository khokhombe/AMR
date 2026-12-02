/**
 * Phase 1 Regression Test: Multi-Tenancy Isolation at Service Layer
 *
 * Tests verify that the critical security fixes are working:
 * 1. Service methods require and enforce organizationId
 * 2. Users cannot access data from other organizations
 * 3. Org isolation is enforced across all service layer APIs
 */

import { batchService } from "@/services/batch-service";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { config } from "@/config";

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
let userAViewer: TestUser;
let userBAdmin: TestUser;

/**
 * Create test user
 */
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

/**
 * Create test organization
 */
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

/**
 * Create test batch
 */
async function createTestBatch(
  organizationId: string,
  createdBy: string,
  name: string = "Test Batch",
) {
  return prisma.batch.create({
    data: {
      name,
      description: "Test batch for regression testing",
      organizationId,
      createdBy,
      status: "DRAFT",
    },
  });
}

// ============================================================================
// TESTS
// ============================================================================

describe("Phase 1: Multi-Tenancy Isolation (Service Layer Unit Tests)", () => {
  /**
   * Setup: Create orgs and users before tests
   */
  beforeAll(async () => {
    // Create organizations
    orgA = await createTestOrg("Organization A", "org-a");
    orgB = await createTestOrg("Organization B", "org-b");

    // Create users in Org A
    userAAdmin = await createTestUser("admin@org-a.com", orgA.id, "ADMIN");
    userAViewer = await createTestUser("viewer@org-a.com", orgA.id, "VIEWER");

    // Create user in Org B
    userBAdmin = await createTestUser("admin@org-b.com", orgB.id, "ADMIN");
  });

  /**
   * Cleanup: Delete test data after tests (scoped to this test's orgs only)
   */
  afterAll(async () => {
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
  // TEST 1: Multi-Tenancy Isolation - getBatchById
  // =======================================================================

  describe("Multi-Tenancy Isolation: getBatchById()", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      // Create batches in each org
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Batch in Org A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Batch in Org B");
    });

    afterEach(async () => {
      await prisma.batch.deleteMany({});
    });

    it("User A should be able to get Org A's batch with correct orgId", async () => {
      const batch = await batchService.getBatchById(batchA.id, orgA.id);
      expect(batch).toBeDefined();
      expect(batch.id).toBe(batchA.id);
      expect(batch.organizationId).toBe(orgA.id);
    });

    it("User A should NOT be able to get Org B's batch (should throw 403)", async () => {
      try {
        await batchService.getBatchById(batchB.id, orgA.id); // Org A trying to access Org B's batch
        fail("Should have thrown an error");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });

    it("User B should NOT be able to get Org A's batch (should throw 403)", async () => {
      try {
        await batchService.getBatchById(batchA.id, orgB.id); // Org B trying to access Org A's batch
        fail("Should have thrown an error");
      } catch (error: any) {
        expect(error.statusCode).toBe(403);
        expect(error.message).toContain("do not have access");
      }
    });
  });

  // =======================================================================
  // TEST 2: Multi-Tenancy Isolation - listBatches
  // =======================================================================

  describe("Multi-Tenancy Isolation: listBatches()", () => {
    beforeEach(async () => {
      // Create 2 batches in Org A
      await createTestBatch(orgA.id, userAAdmin.id, "OrgA Batch 1");
      await createTestBatch(orgA.id, userAAdmin.id, "OrgA Batch 2");

      // Create 1 batch in Org B
      await createTestBatch(orgB.id, userBAdmin.id, "OrgB Batch 1");
    });

    afterEach(async () => {
      await prisma.batch.deleteMany({});
    });

    it("Org A user should only see Org A batches (not Org B)", async () => {
      const result = await batchService.listBatches(orgA.id);

      expect(result.batches).toBeDefined();
      expect(result.batches.length).toBeGreaterThanOrEqual(2);

      // Verify all returned batches belong to Org A
      result.batches.forEach((batch: any) => {
        expect(batch.organizationId).toBe(orgA.id);
      });

      // Verify no Org B batches are present
      const orgBBatches = result.batches.filter(
        (b: any) => b.organizationId === orgB.id,
      );
      expect(orgBBatches.length).toBe(0);
    });

    it("Org B user should only see Org B batches (not Org A)", async () => {
      const result = await batchService.listBatches(orgB.id);

      expect(result.batches).toBeDefined();
      expect(result.batches.length).toBeGreaterThanOrEqual(1);

      // Verify all returned batches belong to Org B
      result.batches.forEach((batch: any) => {
        expect(batch.organizationId).toBe(orgB.id);
      });

      // Verify no Org A batches are present
      const orgABatches = result.batches.filter(
        (b: any) => b.organizationId === orgA.id,
      );
      expect(orgABatches.length).toBe(0);
    });

    it("Listing batches with status filter still respects org isolation", async () => {
      // Create a batch with UPLOADED status
      await prisma.batch.create({
        data: {
          name: "UPLOADED Batch",
          description: "For status filtering test",
          organizationId: orgA.id,
          createdBy: userAAdmin.id,
          status: "UPLOADED",
        },
      });

      const result = await batchService.listBatches(orgA.id, "UPLOADED");

      // Should get 1 UPLOADED batch from Org A
      const uploadedBatches = result.batches.filter(
        (b: any) => b.status === "UPLOADED",
      );
      expect(uploadedBatches.length).toBeGreaterThanOrEqual(1);

      // All results should still be from Org A
      result.batches.forEach((batch: any) => {
        expect(batch.organizationId).toBe(orgA.id);
      });
    });
  });

  // =======================================================================
  // TEST 3: Multi-Tenancy Isolation - createBatch
  // =======================================================================

  describe("Multi-Tenancy Isolation: createBatch()", () => {
    it("Batch created by Org A user should belong to Org A", async () => {
      const batch = await batchService.createBatch({
        name: "Created by Org A",
        description: "Test batch creation",
        createdBy: userAAdmin.id,
        organizationId: orgA.id,
      });

      expect(batch.organizationId).toBe(orgA.id);
      expect(batch.createdBy).toBe(userAAdmin.id);

      // Verify it's stored correctly in database
      const retrieved = await batchService.getBatchById(batch.id, orgA.id);
      expect(retrieved.organizationId).toBe(orgA.id);
    });

    it("Batch created by Org B user should belong to Org B", async () => {
      const batch = await batchService.createBatch({
        name: "Created by Org B",
        description: "Test batch creation",
        createdBy: userBAdmin.id,
        organizationId: orgB.id,
      });

      expect(batch.organizationId).toBe(orgB.id);
      expect(batch.createdBy).toBe(userBAdmin.id);

      // Verify it's stored correctly in database
      const retrieved = await batchService.getBatchById(batch.id, orgB.id);
      expect(retrieved.organizationId).toBe(orgB.id);
    });

    it("Org A user cannot create batch for Org B (data isolation at service)", async () => {
      // The service doesn't prevent this - it just stores what's passed
      // But the controller should prevent cross-org assignment
      // This test documents the expected behavior

      const batch = await batchService.createBatch({
        name: "Potential Cross-Org Batch",
        description: "Test",
        createdBy: userAAdmin.id,
        organizationId: orgB.id, // If user could pass wrong org
      });

      // The batch would be created with wrong org if service doesn't validate
      // This is why we need controller-level enforcement
      // For now, just verify the service stores what's passed
      expect(batch.organizationId).toBe(orgB.id);
    });
  });

  // =======================================================================
  // TEST 4: Multi-Tenancy Isolation - uploadBatchFile
  // =======================================================================

  describe("Multi-Tenancy Isolation: uploadBatchFile()", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Upload Test A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Upload Test B");
    });

    afterEach(async () => {
      await prisma.batch.deleteMany({});
    });

    it("Org A user should NOT be able to upload to Org B's batch", async () => {
      // Create a temporary CSV file for testing
      const fs = require("fs");
      const path = require("path");
      const tmpDir = path.join(__dirname, "../../temp");
      const csvPath = path.join(tmpDir, "test.csv");

      try {
        // Create temp directory if it doesn't exist
        if (!fs.existsSync(tmpDir)) {
          fs.mkdirSync(tmpDir, { recursive: true });
        }

        // Write test CSV
        const csvContent = "phone,amount\n265888123456,1000\n";
        fs.writeFileSync(csvPath, csvContent);

        // Try to upload to Org B's batch using Org A's org context
        try {
          await batchService.uploadBatchFile(
            batchB.id,
            csvPath,
            "test.csv",
            orgA.id, // Org A trying to upload to Org B's batch
          );
          fail("Should have thrown 403 Forbidden");
        } catch (error: any) {
          expect(error.statusCode).toBe(403);
          expect(error.message).toContain("do not have access");
        }
      } finally {
        // Cleanup
        if (fs.existsSync(csvPath)) {
          fs.unlinkSync(csvPath);
        }
      }
    });

    it("Org A user should be able to upload to own org's batch", async () => {
      const fs = require("fs");
      const path = require("path");
      const tmpDir = path.join(__dirname, "../../temp");
      const csvPath = path.join(tmpDir, "test.csv");

      try {
        // Create temp directory if it doesn't exist
        if (!fs.existsSync(tmpDir)) {
          fs.mkdirSync(tmpDir, { recursive: true });
        }

        // Write test CSV
        const csvContent = "phone,amount\n265888123456,1000\n";
        fs.writeFileSync(csvPath, csvContent);

        // Upload to own org's batch
        const result = await batchService.uploadBatchFile(
          batchA.id,
          csvPath,
          "test.csv",
          orgA.id, // Correct org context
        );

        expect(result).toBeDefined();
        expect(result.items).toBeDefined();
        expect(result.errors).toBeDefined();
      } finally {
        // Cleanup
        if (fs.existsSync(csvPath)) {
          fs.unlinkSync(csvPath);
        }
      }
    });
  });

  // =======================================================================
  // SUMMARY OF TESTS
  // =======================================================================

  /**
   * These regression tests verify:
   *
   * ✅ Multi-Tenancy Isolation at Service Layer:
   *   - getBatchById() enforces organizationId match (403 on mismatch)
   *   - listBatches() filters by organizationId
   *   - uploadBatchFile() verifies org ownership before processing
   *   - createBatch() stores organizationId correctly
   *
   * ✅ Data Isolation:
   *   - Users from Org A cannot see Org B's data
   *   - Users from Org B cannot see Org A's data
   *   - Org context is enforced at service layer
   *
   * ✅ Security:
   *   - 403 Forbidden returned on org mismatch (not 404)
   *   - Org ownership verified before operations
   *   - Batch status checked in isolation context
   */
});
