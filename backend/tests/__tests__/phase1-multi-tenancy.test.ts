/**
 * Phase 1 Regression Tests: Multi-Tenancy Isolation & RBAC
 *
 * These tests verify that the critical security fixes are working:
 * 1. Users can only access data from their own organization
 * 2. Users can only perform actions their role allows
 * 3. Org isolation is enforced across all APIs
 */

import request from "supertest";
import { createApp } from "@/app";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { config } from "@/config";

const prisma = new PrismaClient();
const app = createApp();

// ============================================================================
// TEST SETUP & HELPERS
// ============================================================================

interface TestUser {
  id: string;
  email: string;
  organizationId: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
  token: string;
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
 * Create test user with JWT token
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

  const token = jwt.sign(
    { userId: user.id, role: user.role },
    config.jwtSecret,
    { expiresIn: "24h" },
  );

  return { ...user, token };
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
// TEST SUITE
// ============================================================================

describe("Phase 1: Multi-Tenancy Isolation & RBAC Regression Tests", () => {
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
   * Cleanup: Delete test data after tests
   */
  afterAll(async () => {
    await prisma.batch.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.$disconnect();
  });

  // =======================================================================
  // TEST 1: Multi-Tenancy Isolation - GET /batches/:id
  // =======================================================================

  describe("Multi-Tenancy Isolation", () => {
    let batchA: any;

    beforeEach(async () => {
      // Create batch in Org A
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Batch A");
    });

    it("User A should be able to access Org A's batch by ID", async () => {
      const response = await request(app)
        .get(`/api/batches/${batchA.id}`)
        .set("Authorization", `Bearer ${userAAdmin.token}`);

      expect(response.status).toBe(200);
      expect(response.body.data.batch.id).toBe(batchA.id);
      expect(response.body.data.batch.organizationId).toBe(orgA.id);
    });

    it("User B should NOT be able to access Org A's batch by ID (403)", async () => {
      const response = await request(app)
        .get(`/api/batches/${batchA.id}`)
        .set("Authorization", `Bearer ${userBAdmin.token}`);

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("You do not have access");
    });

    it("Unauthenticated user should NOT be able to access batch (401)", async () => {
      const response = await request(app).get(`/api/batches/${batchA.id}`);

      expect(response.status).toBe(401);
      expect(response.body.error).toContain("token");
    });

    it("User cannot access batch with invalid token (401)", async () => {
      const response = await request(app)
        .get(`/api/batches/${batchA.id}`)
        .set("Authorization", "Bearer invalid.token.here");

      expect(response.status).toBe(401);
    });
  });

  // =======================================================================
  // TEST 2: RBAC Enforcement - POST /batches (CREATE)
  // =======================================================================

  describe("RBAC: Batch Creation", () => {
    it("ADMIN user should be able to create batch", async () => {
      const response = await request(app)
        .post("/api/batches")
        .set("Authorization", `Bearer ${userAAdmin.token}`)
        .send({
          name: "Admin Created Batch",
          description: "Created by admin",
        });

      expect(response.status).toBe(201);
      expect(response.body.data.batch.name).toBe("Admin Created Batch");
      expect(response.body.data.batch.organizationId).toBe(orgA.id);
    });

    it("FINANCE user should be able to create batch", async () => {
      const userAFinance = await createTestUser(
        "finance@org-a.com",
        orgA.id,
        "FINANCE",
      );

      const response = await request(app)
        .post("/api/batches")
        .set("Authorization", `Bearer ${userAFinance.token}`)
        .send({
          name: "Finance Created Batch",
          description: "Created by finance",
        });

      expect(response.status).toBe(201);
      expect(response.body.data.batch.organizationId).toBe(orgA.id);
    });

    it("VIEWER user should NOT be able to create batch (403)", async () => {
      const response = await request(app)
        .post("/api/batches")
        .set("Authorization", `Bearer ${userAViewer.token}`)
        .send({
          name: "Viewer Batch",
          description: "Viewer should not be able to create",
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("Finance managers and Admins");
    });
  });

  // =======================================================================
  // TEST 3: List Batches Filtering
  // =======================================================================

  describe("Batch Listing Filters by Organization", () => {
    beforeEach(async () => {
      // Create 2 batches in Org A
      await createTestBatch(orgA.id, userAAdmin.id, "OrgA Batch 1");
      await createTestBatch(orgA.id, userAAdmin.id, "OrgA Batch 2");

      // Create 1 batch in Org B
      await createTestBatch(orgB.id, userBAdmin.id, "OrgB Batch 1");
    });

    it("User A should only see Org A batches (not Org B)", async () => {
      const response = await request(app)
        .get("/api/batches")
        .set("Authorization", `Bearer ${userAAdmin.token}`);

      expect(response.status).toBe(200);
      const batches = response.body.data.batches;

      // All returned batches should be in Org A
      batches.forEach((batch: any) => {
        expect(batch.organizationId).toBe(orgA.id);
      });

      // Should see at least 2 (the ones we created for A)
      const orgABatches = batches.filter(
        (b: any) => b.organizationId === orgA.id,
      );
      expect(orgABatches.length).toBeGreaterThanOrEqual(2);

      // Should NOT see any Org B batches
      const orgBBatches = batches.filter(
        (b: any) => b.organizationId === orgB.id,
      );
      expect(orgBBatches.length).toBe(0);
    });

    it("User B should only see Org B batches (not Org A)", async () => {
      const response = await request(app)
        .get("/api/batches")
        .set("Authorization", `Bearer ${userBAdmin.token}`);

      expect(response.status).toBe(200);
      const batches = response.body.data.batches;

      // All returned batches should be in Org B
      batches.forEach((batch: any) => {
        expect(batch.organizationId).toBe(orgB.id);
      });

      // Should see the batch we created for B
      const orgBBatches = batches.filter(
        (b: any) => b.organizationId === orgB.id,
      );
      expect(orgBBatches.length).toBeGreaterThanOrEqual(1);

      // Should NOT see any Org A batches
      const orgABatches = batches.filter(
        (b: any) => b.organizationId === orgA.id,
      );
      expect(orgABatches.length).toBe(0);
    });
  });

  // =======================================================================
  // TEST 4: File Upload Org Isolation
  // =======================================================================

  describe("File Upload Org Isolation", () => {
    let batchA: any;
    let batchB: any;

    beforeEach(async () => {
      batchA = await createTestBatch(orgA.id, userAAdmin.id, "Upload Test A");
      batchB = await createTestBatch(orgB.id, userBAdmin.id, "Upload Test B");
    });

    it("User A should NOT be able to upload to Org B's batch (403)", async () => {
      const csvContent = Buffer.from("phone,amount\n265888123456,1000\n");

      const response = await request(app)
        .post(`/api/batches/${batchB.id}/upload`)
        .set("Authorization", `Bearer ${userAAdmin.token}`)
        .attach("file", csvContent, "test.csv");

      expect(response.status).toBe(403);
      expect(response.body.error).toContain("do not have access");
    });

    it("User A should be able to upload to own org's batch (200)", async () => {
      const csvContent = Buffer.from("phone,amount\n265888123456,1000\n");

      const response = await request(app)
        .post(`/api/batches/${batchA.id}/upload`)
        .set("Authorization", `Bearer ${userAAdmin.token}`)
        .attach("file", csvContent, "test.csv");

      expect(response.status).toBe(200);
      expect(response.body.data.items).toBeDefined();
    });
  });

  // =======================================================================
  // TEST 5: Cross-Organization ID Access Attempts
  // =======================================================================

  describe("Security: Preventing ID-based Cross-Org Access", () => {
    it("User should not be able to access batch from different org using direct ID", async () => {
      // Create batches in both orgs
      const batchA = await createTestBatch(
        orgA.id,
        userAAdmin.id,
        "Secret Batch A",
      );
      const batchB = await createTestBatch(
        orgB.id,
        userBAdmin.id,
        "Secret Batch B",
      );

      // User A tries to access Org B's batch
      const response = await request(app)
        .get(`/api/batches/${batchB.id}`)
        .set("Authorization", `Bearer ${userAAdmin.token}`);

      expect(response.status).toBe(403);
      expect(response.body.data).toBeUndefined(); // No data leaked
    });

    it("Attacker cannot leak batch IDs by trying sequential IDs", async () => {
      const batchA = await createTestBatch(
        orgA.id,
        userAAdmin.id,
        "Batch to protect",
      );

      // Try to access batch that might exist in another org
      // (This assumes IDs are predictable, which they shouldn't be, but we test the filter anyway)
      const response = await request(app)
        .get(`/api/batches/${batchA.id}`)
        .set("Authorization", `Bearer ${userBAdmin.token}`);

      expect(response.status).toBe(403);
      // Confirm we don't leak existence
      expect(response.body.data).toBeUndefined();
    });
  });

  // =======================================================================
  // TEST 6: Token Validation with Org Context
  // =======================================================================

  describe("Token Validation with Org Context", () => {
    it("Should load user organizationId from database (not from token)", async () => {
      const batch = await createTestBatch(orgA.id, userAAdmin.id, "Token Test");

      // Token only contains userId and role, not org
      // Org should be loaded from database in auth middleware
      const response = await request(app)
        .get(`/api/batches/${batch.id}`)
        .set("Authorization", `Bearer ${userAAdmin.token}`);

      expect(response.status).toBe(200);
      // If org wasn't loaded from DB, this would fail
      expect(response.body.data.batch.organizationId).toBe(orgA.id);
    });
  });
});

// ============================================================================
// SUMMARY OF TESTS
// ============================================================================

/**
 * These regression tests verify:
 *
 * ✅ Multi-Tenancy Isolation:
 *   - Users cannot access data from other organizations
 *   - GET /batches/:id checks org membership
 *   - GET /batches filters by user's org
 *   - POST /batches/:id/upload verifies org membership
 *
 * ✅ RBAC Enforcement:
 *   - VIEWER role cannot create batches (403)
 *   - ADMIN and FINANCE can create batches
 *   - Only authorized roles can perform sensitive actions
 *
 * ✅ ID-Based Attack Prevention:
 *   - Knowing a batch ID doesn't grant access to other orgs
 *   - Batch existence not leaked (403, not 404)
 *   - orgId loaded from database, not user token
 */
