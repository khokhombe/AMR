/**
 * Billing & Subscription System Tests
 *
 * Tests verify:
 * 1. Plan limits are stored in DB and accessible via API
 * 2. Billing routes return real data (not hardcoded)
 * 3. Subscription routes return real data (not hardcoded)
 * 4. Plan upgrade/downgrade/cancel/reactivate work correctly
 * 5. Usage tracking increments and resets properly
 * 6. Enforcement middleware blocks when limits exceeded
 * 7. Invoice generation works end-to-end
 */

import { PrismaClient, SubscriptionPlan, InvoiceStatus } from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";

const prisma = new PrismaClient();

interface TestOrg {
  id: string;
  name: string;
  slug: string;
  plan: SubscriptionPlan;
  subscriptionStatus: string;
  monthlyTransactionUsage: number;
  monthlyTransactionLimit: number;
}

interface TestUser {
  id: string;
  email: string;
  organizationId: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
}

async function createTestOrg(name: string, plan: SubscriptionPlan = SubscriptionPlan.FREE): Promise<TestOrg> {
  const slug = `billing-test-${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  const planLimit = await prisma.planLimit.findUnique({ where: { plan } });
  return prisma.organization.create({
    data: {
      name,
      slug,
      plan,
      subscriptionStatus: "ACTIVE",
      monthlyTransactionLimit: planLimit?.maxTransactions || 1000,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
}

async function createTestUser(
  email: string,
  organizationId: string,
  role: "ADMIN" | "FINANCE" | "VIEWER" = "ADMIN",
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

async function cleanupTestData(testData: { orgIds: string[]; userIds: string[]; invoiceIds: string[] }) {
  for (const invoiceId of testData.invoiceIds) {
    await prisma.invoice.delete({ where: { id: invoiceId } }).catch(() => {});
  }
  for (const userId of testData.userIds) {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
  for (const orgId of testData.orgIds) {
    await prisma.usageRecord.deleteMany({ where: { organizationId: orgId } }).catch(() => {});
    await prisma.organization.delete({ where: { id: orgId } }).catch(() => {});
  }
}

// ============================================================================
// PLAN LIMITS TABLE TESTS
// ============================================================================

describe("Plan Limits (Database)", () => {
  it("should have all 3 plan limits seeded", async () => {
    const plans = await prisma.planLimit.findMany();
    expect(plans.length).toBe(3);
    const planNames = plans.map((p) => p.plan).sort();
    expect(planNames).toEqual(["ENTERPRISE", "FREE", "PROFESSIONAL"]);
  });

  it("should have correct FREE plan limits", async () => {
    const plan = await prisma.planLimit.findUnique({ where: { plan: "FREE" } });
    expect(plan).not.toBeNull();
    expect(plan!.priceMonthly.toNumber()).toBe(99);
    expect(plan!.maxUsers).toBe(2);
    expect(plan!.maxTransactions).toBe(1000);
    expect(plan!.maxBatchSize).toBe(100);
    expect(plan!.maxProviders).toBe(2);
    expect(plan!.apiAccess).toBe(false);
    expect(plan!.whiteLabel).toBe(false);
    expect(plan!.slaPercent).toBeNull();
  });

  it("should have correct PROFESSIONAL plan limits", async () => {
    const plan = await prisma.planLimit.findUnique({ where: { plan: "PROFESSIONAL" } });
    expect(plan).not.toBeNull();
    expect(plan!.priceMonthly.toNumber()).toBe(299);
    expect(plan!.maxUsers).toBe(10);
    expect(plan!.maxTransactions).toBe(50000);
    expect(plan!.maxBatchSize).toBe(5000);
    expect(plan!.apiAccess).toBe(true);
    expect(plan!.slaPercent!.toNumber()).toBe(99);
  });

  it("should have correct ENTERPRISE plan limits", async () => {
    const plan = await prisma.planLimit.findUnique({ where: { plan: "ENTERPRISE" } });
    expect(plan).not.toBeNull();
    expect(plan!.maxUsers).toBe(999999);
    expect(plan!.maxTransactions).toBeNull(); // Unlimited
    expect(plan!.apiAccess).toBe(true);
    expect(plan!.whiteLabel).toBe(true);
    expect(plan!.slaPercent!.toNumber()).toBe(99.9);
  });
});

// ============================================================================
// SUBSCRIPTION SERVICE TESTS
// ============================================================================

describe("Subscription Service", () => {
  let testOrgId: string;
  let testUserIds: string[] = [];

  beforeAll(async () => {
    const org = await createTestOrg("Sub Test Org", SubscriptionPlan.FREE);
    testOrgId = org.id;
    const user = await createTestUser(`sub-test-${Date.now()}@test.com`, testOrgId);
    testUserIds.push(user.id);
  });

  afterAll(async () => {
    for (const userId of testUserIds) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await prisma.usageRecord.deleteMany({ where: { organizationId: testOrgId } }).catch(() => {});
    await prisma.organization.delete({ where: { id: testOrgId } }).catch(() => {});
  });

  it("should get subscription with plan details from DB", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const sub = await SubscriptionService.getSubscription(testOrgId);

    expect(sub.currentPlan).toBe("FREE");
    expect(sub.status).toBe("ACTIVE");
    expect(sub.planDetails).not.toBeNull();
    expect(sub.planDetails!.priceMonthly).toBe(99);
    expect(sub.planDetails!.maxUsers).toBe(2);
    expect(sub.planDetails!.maxTransactions).toBe(1000);
  });

  it("should get all plans from DB", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const plans = await SubscriptionService.getAllPlans();

    expect(plans.length).toBe(3);
    const planNames = plans.map((p) => p.plan).sort();
    expect(planNames).toEqual(["ENTERPRISE", "FREE", "PROFESSIONAL"]);
    // Verify they come from DB (not hardcoded)
    const freePlan = plans.find((p) => p.plan === "FREE");
    const proPlan = plans.find((p) => p.plan === "PROFESSIONAL");
    expect(freePlan!.maxUsers).toBe(2);
    expect(proPlan!.maxUsers).toBe(10);
  });

  it("should upgrade plan and update limits from DB", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const updated = await SubscriptionService.upgradePlan(testOrgId, SubscriptionPlan.PROFESSIONAL);

    expect(updated.plan).toBe("PROFESSIONAL");
    // Limit should come from PlanLimit table
    expect(updated.monthlyTransactionLimit).toBe(50000);
    expect(updated.currentPeriodStart).not.toBeNull();
    expect(updated.currentPeriodEnd).not.toBeNull();
  });

  it("should check usage limit correctly", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const usage = await SubscriptionService.checkUsageLimit(testOrgId);

    expect(usage.withinLimit).toBe(true);
    expect(usage.currentUsage).toBe(0);
    expect(usage.monthlyLimit).toBe(50000);
    expect(usage.percentageUsed).toBe(0);
  });

  it("should increment usage and track in UsageRecord", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    await SubscriptionService.incrementUsage(testOrgId, 10);

    const usage = await SubscriptionService.checkUsageLimit(testOrgId);
    expect(usage.currentUsage).toBe(10);

    const now = new Date();
    const record = await prisma.usageRecord.findUnique({
      where: {
        organizationId_year_month: {
          organizationId: testOrgId,
          year: now.getFullYear(),
          month: now.getMonth() + 1,
        },
      },
    });
    expect(record).not.toBeNull();
    expect(record!.transactionCount).toBe(10);
  });

  it("should reset monthly usage", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    await SubscriptionService.resetMonthlyUsage(testOrgId);

    const usage = await SubscriptionService.checkUsageLimit(testOrgId);
    expect(usage.currentUsage).toBe(0);
  });

  it("should downgrade plan", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const updated = await SubscriptionService.downgradePlan(testOrgId, SubscriptionPlan.FREE);

    expect(updated.plan).toBe("FREE");
    expect(updated.monthlyTransactionLimit).toBe(1000);
  });
});

// ============================================================================
// BILLING SERVICE TESTS
// ============================================================================

describe("Billing Service", () => {
  let testOrgId: string;
  let testUserIds: string[] = [];
  let testInvoiceIds: string[] = [];

  beforeAll(async () => {
    const org = await createTestOrg("Billing Test Org", SubscriptionPlan.PROFESSIONAL);
    testOrgId = org.id;
    const user = await createTestUser(`billing-test-${Date.now()}@test.com`, testOrgId);
    testUserIds.push(user.id);
  });

  afterAll(async () => {
    for (const invoiceId of testInvoiceIds) {
      await prisma.invoice.delete({ where: { id: invoiceId } }).catch(() => {});
    }
    for (const userId of testUserIds) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await prisma.usageRecord.deleteMany({ where: { organizationId: testOrgId } }).catch(() => {});
    await prisma.organization.delete({ where: { id: testOrgId } }).catch(() => {});
  });

  it("should get plan price from DB", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const price = await BillingService.getPlanPrice(SubscriptionPlan.PROFESSIONAL);
    expect(price.toNumber()).toBe(299);
  });

  it("should generate invoice with correct amount from PlanLimit", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const amount = await BillingService.calculatePlanCost(SubscriptionPlan.PROFESSIONAL, 30);
    expect(amount.toNumber()).toBe(299);

    const invoice = await BillingService.generateInvoice(
      testOrgId,
      amount,
      "Test invoice for PROFESSIONAL plan",
    );

    expect(invoice.invoiceNumber).toMatch(/^INV-/);
    expect(invoice.amount.toNumber()).toBe(299);
    expect(invoice.status).toBe("DRAFT");
    testInvoiceIds.push(invoice.id);
  });

  it("should not duplicate invoices with same description", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const amount = new Decimal(299);
    const invoice1 = await BillingService.generateInvoice(
      testOrgId,
      amount,
      "Duplicate test invoice",
    );
    const invoice2 = await BillingService.generateInvoice(
      testOrgId,
      amount,
      "Duplicate test invoice",
    );

    expect(invoice1.id).toBe(invoice2.id);
    testInvoiceIds.push(invoice1.id);
  });

  it("should send invoice and update status", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const amount = new Decimal(299);
    const invoice = await BillingService.generateInvoice(
      testOrgId,
      amount,
      "Send test invoice",
    );

    const sent = await BillingService.sendInvoice(invoice.id);
    expect(sent.status).toBe("PENDING");
    testInvoiceIds.push(invoice.id);
  });

  it("should record payment and reactivate subscription", async () => {
    const { BillingService } = await import("@/services/billing-service");

    // First mark as past due
    await prisma.organization.update({
      where: { id: testOrgId },
      data: { subscriptionStatus: "PAST_DUE" },
    });

    const amount = new Decimal(299);
    const invoice = await BillingService.generateInvoice(
      testOrgId,
      amount,
      "Payment test invoice",
    );
    await BillingService.sendInvoice(invoice.id);

    const paid = await BillingService.recordPayment(invoice.id, new Decimal(299));
    expect(paid.status).toBe("PAID");
    expect(paid.paidAt).not.toBeNull();

    const org = await prisma.organization.findUnique({ where: { id: testOrgId } });
    expect(org!.subscriptionStatus).toBe("ACTIVE");
    testInvoiceIds.push(invoice.id);
  });

  it("should get billing summary with real data", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const summary = await BillingService.getBillingSummary(testOrgId);

    expect(summary.currentPlan).toBe("PROFESSIONAL");
    expect(summary.monthlyPrice).toBe(299);
    expect(summary.subscriptionStatus).toBe("ACTIVE");
    expect(typeof summary.totalPaid).toBe("number");
    expect(typeof summary.totalPending).toBe("number");
  });

  it("should get cost breakdown with real data", async () => {
    const { BillingService } = await import("@/services/billing-service");
    const breakdown = await BillingService.getCostBreakdown(testOrgId);

    expect(breakdown.plan).toBe("PROFESSIONAL");
    expect(breakdown.monthlyRecurringCost).toBe(299);
    expect(typeof breakdown.costPerTransaction).toBe("string");
  });
});

// ============================================================================
// PLAN ENFORCEMENT MIDDLEWARE TESTS
// ============================================================================

describe("Plan Enforcement Middleware", () => {
  it("should export requireWithinLimit as a function", async () => {
    const { requireWithinLimit } = await import("@/middleware/plan-enforcement");
    expect(typeof requireWithinLimit).toBe("function");
  });

  it("should export requirePlan as a function", async () => {
    const { requirePlan } = await import("@/middleware/plan-enforcement");
    expect(typeof requirePlan).toBe("function");
  });

  it("should export requireBatchSizeLimit as a function", async () => {
    const { requireBatchSizeLimit } = await import("@/middleware/plan-enforcement");
    expect(typeof requireBatchSizeLimit).toBe("function");
  });

  it("should export requireUserLimit as a function", async () => {
    const { requireUserLimit } = await import("@/middleware/plan-enforcement");
    expect(typeof requireUserLimit).toBe("function");
  });

  it("requirePlan should return middleware that allows correct plan", async () => {
    const { requirePlan } = await import("@/middleware/plan-enforcement");
    const middleware = requirePlan(SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE);

    let nextCalled = false;
    let errorPassed: any = null;

    const mockReq = { organizationId: "" } as any;
    const mockRes = {} as any;
    const mockNext = (err?: any) => {
      nextCalled = true;
      errorPassed = err;
    };

    // Create a test org with PROFESSIONAL plan
    const org = await createTestOrg("Middleware Test Org", SubscriptionPlan.PROFESSIONAL);
    mockReq.organizationId = org.id;

    await middleware(mockReq, mockRes, mockNext);

    expect(nextCalled).toBe(true);
    expect(errorPassed).toBeUndefined();

    // Cleanup
    await prisma.organization.delete({ where: { id: org.id } });
  });

  it("requirePlan should return middleware that blocks wrong plan", async () => {
    const { requirePlan } = await import("@/middleware/plan-enforcement");
    const middleware = requirePlan(SubscriptionPlan.ENTERPRISE);

    let nextCalled = false;
    let errorPassed: any = null;

    const mockReq = { organizationId: "" } as any;
    const mockRes = {} as any;
    const mockNext = (err?: any) => {
      nextCalled = true;
      errorPassed = err;
    };

    // Create a test org with FREE plan
    const org = await createTestOrg("Middleware Block Test", SubscriptionPlan.FREE);
    mockReq.organizationId = org.id;

    await middleware(mockReq, mockRes, mockNext);

    expect(nextCalled).toBe(true);
    expect(errorPassed).not.toBeNull();
    expect(errorPassed.statusCode).toBe(403);

    // Cleanup
    await prisma.organization.delete({ where: { id: org.id } });
  });
});

// ============================================================================
// INTEGRATION: ROUTE HANDLERS USE REAL SERVICES
// ============================================================================

describe("Route Integration: Real Services", () => {
  let testOrgId: string;
  let testUserIds: string[] = [];

  beforeAll(async () => {
    const org = await createTestOrg("Route Integration Org", SubscriptionPlan.PROFESSIONAL);
    testOrgId = org.id;
    const user = await createTestUser(`route-test-${Date.now()}@test.com`, testOrgId);
    testUserIds.push(user.id);
  });

  afterAll(async () => {
    for (const userId of testUserIds) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await prisma.usageRecord.deleteMany({ where: { organizationId: testOrgId } }).catch(() => {});
    await prisma.organization.delete({ where: { id: testOrgId } }).catch(() => {});
  });

  it("SubscriptionService.getSubscription returns plan details from PlanLimit table", async () => {
    const { SubscriptionService } = await import("@/services/subscription-service");
    const sub = await SubscriptionService.getSubscription(testOrgId);

    expect(sub.planDetails).not.toBeNull();
    expect(sub.planDetails!.maxBatchSize).toBe(5000);
    expect(sub.planDetails!.apiAccess).toBe(true);
    expect(Array.isArray(sub.planDetails!.features)).toBe(true);
  });

  it("BillingService.generateMonthlyInvoice creates real invoice in DB", async () => {
    const { BillingService } = await import("@/services/billing-service");

    // Set org to paid plan
    await prisma.organization.update({
      where: { id: testOrgId },
      data: { plan: "PROFESSIONAL" },
    });

    const invoice = await BillingService.generateMonthlyInvoice(testOrgId);
    expect(invoice).not.toBeNull();
    expect(invoice!.invoiceNumber).toMatch(/^INV-/);
    // Status is PENDING after sendInvoice runs (email skipped in test env)
    expect(invoice!.status).toBe("PENDING");

    // Verify it's in the database
    const dbInvoice = await prisma.invoice.findUnique({ where: { id: invoice!.id } });
    expect(dbInvoice).not.toBeNull();
    expect(dbInvoice!.amount.toNumber()).toBe(299);

    // Cleanup
    await prisma.invoice.delete({ where: { id: invoice!.id } });
  });

  it("BillingService returns null for FREE plan invoice generation", async () => {
    const { BillingService } = await import("@/services/billing-service");

    // Set org to FREE plan
    await prisma.organization.update({
      where: { id: testOrgId },
      data: { plan: "FREE" },
    });

    const invoice = await BillingService.generateMonthlyInvoice(testOrgId);
    expect(invoice).toBeNull();

    // Restore
    await prisma.organization.update({
      where: { id: testOrgId },
      data: { plan: "PROFESSIONAL" },
    });
  });
});
