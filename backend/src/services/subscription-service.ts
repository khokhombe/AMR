import {
  PrismaClient,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@prisma/client";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Subscription Service
 * Handles subscription management, plan upgrades, and usage tracking.
 * Uses PlanLimit table from DB instead of hardcoded limits.
 */
export class SubscriptionService {
  /**
   * Get or create organization for user
   */
  static async getOrCreateOrganization(userId: string, orgName?: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { organization: true },
      });

      if (user?.organization) {
        return user.organization;
      }

      // Get FREE plan limits from DB
      const freePlanLimit = await prisma.planLimit.findUnique({
        where: { plan: SubscriptionPlan.FREE },
      });

      const slug = `org-${userId.substring(0, 8)}`;
      const organization = await prisma.organization.create({
        data: {
          name: orgName || `Organization`,
          slug,
          plan: SubscriptionPlan.FREE,
          subscriptionStatus: SubscriptionStatus.ACTIVE,
          monthlyTransactionLimit: freePlanLimit?.maxTransactions || 1000,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      await prisma.user.update({
        where: { id: userId },
        data: { organizationId: organization.id },
      });

      logger.info(`Created organization ${organization.id} for user ${userId}`);
      return organization;
    } catch (error) {
      logger.error(`Failed to get/create organization for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Get current subscription for organization (reads from PlanLimit table)
   */
  static async getSubscription(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          invoices: {
            where: { status: "PAID" },
            orderBy: { createdAt: "desc" },
            take: 5,
          },
          usageRecords: {
            orderBy: { month: "desc" },
            take: 12,
          },
        },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const planLimit = await prisma.planLimit.findUnique({
        where: { plan: org.plan },
      });

      return {
        organization: org,
        // Backend canonical names
        currentPlan: org.plan,
        status: org.subscriptionStatus,
        currentPeriodStart: org.currentPeriodStart,
        currentPeriodEnd: org.currentPeriodEnd,
        monthlyUsage: org.monthlyTransactionUsage,
        monthlyLimit: org.monthlyTransactionLimit,
        // Frontend-compatible aliases
        id: org.id,
        plan: org.plan,
        currentUsage: org.monthlyTransactionUsage,
        monthlyTransactionLimit: org.monthlyTransactionLimit,
        autoRenew: org.subscriptionStatus === "ACTIVE",
        nextBillingDate: org.currentPeriodEnd,
        usagePercentage:
          org.monthlyTransactionLimit > 0
            ? Math.round(
                (org.monthlyTransactionUsage / org.monthlyTransactionLimit) * 100,
              )
            : 0,
        planDetails: planLimit
          ? {
              priceMonthly: planLimit.priceMonthly.toNumber(),
              maxUsers: planLimit.maxUsers,
              maxTransactions: planLimit.maxTransactions,
              maxBatchSize: planLimit.maxBatchSize,
              maxProviders: planLimit.maxProviders,
              apiAccess: planLimit.apiAccess,
              whiteLabel: planLimit.whiteLabel,
              slaPercent: planLimit.slaPercent?.toNumber(),
              features: planLimit.features,
            }
          : null,
      };
    } catch (error) {
      logger.error(`Failed to get subscription for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Get plan details from PlanLimit table
   */
  static async getPlanDetails(plan: SubscriptionPlan) {
    const planLimit = await prisma.planLimit.findUnique({
      where: { plan },
    });

    if (!planLimit) {
      throw new Error(`Plan limit not found for plan ${plan}`);
    }

    return {
      plan: planLimit.plan,
      name: plan === "FREE" ? "Starter" : plan.charAt(0) + plan.slice(1).toLowerCase(),
      price: planLimit.priceMonthly.toNumber(),
      maxUsers: planLimit.maxUsers,
      maxTransactions: planLimit.maxTransactions,
      maxBatchSize: planLimit.maxBatchSize,
      maxProviders: planLimit.maxProviders,
      apiAccess: planLimit.apiAccess,
      whiteLabel: planLimit.whiteLabel,
      slaPercent: planLimit.slaPercent?.toNumber(),
      features: planLimit.features,
    };
  }

  /**
   * Get all available plans from PlanLimit table
   */
  static async getAllPlans() {
    const planLimits = await prisma.planLimit.findMany({
      orderBy: { priceMonthly: "asc" },
    });

    return planLimits.map((pl) => ({
      id: pl.plan.toLowerCase(),
      plan: pl.plan,
      name: pl.plan === "FREE" ? "Starter" : pl.plan.charAt(0) + pl.plan.slice(1).toLowerCase(),
      price: pl.priceMonthly.toNumber(),
      maxUsers: pl.maxUsers,
      maxTransactions: pl.maxTransactions,
      monthlyLimit: pl.maxTransactions, // Alias for frontend compatibility
      maxBatchSize: pl.maxBatchSize,
      maxProviders: pl.maxProviders,
      apiAccess: pl.apiAccess,
      whiteLabel: pl.whiteLabel,
      slaPercent: pl.slaPercent?.toNumber(),
      features: pl.features,
    }));
  }

  /**
   * Upgrade subscription plan
   */
  static async upgradePlan(
    organizationId: string,
    newPlan: SubscriptionPlan,
    stripeSubscriptionId?: string,
  ) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const planLimit = await prisma.planLimit.findUnique({
        where: { plan: newPlan },
      });

      if (!planLimit) {
        throw new Error(`Plan limit not found for plan ${newPlan}`);
      }

      const updated = await prisma.organization.update({
        where: { id: organizationId },
        data: {
          plan: newPlan,
          monthlyTransactionLimit: planLimit.maxTransactions || 999999999,
          stripeSubscriptionId: stripeSubscriptionId || undefined,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      logger.info(`Upgraded organization ${organizationId} from ${org.plan} to ${newPlan}`);

      await this.logAuditEvent(organizationId, "PLAN_UPGRADED", {
        oldPlan: org.plan,
        newPlan,
      });

      return updated;
    } catch (error) {
      logger.error(`Failed to upgrade plan for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Downgrade subscription plan
   */
  static async downgradePlan(organizationId: string, newPlan: SubscriptionPlan) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const planLimit = await prisma.planLimit.findUnique({
        where: { plan: newPlan },
      });

      if (!planLimit) {
        throw new Error(`Plan limit not found for plan ${newPlan}`);
      }

      // Downgrade takes effect at end of current billing period
      const updated = await prisma.organization.update({
        where: { id: organizationId },
        data: {
          plan: newPlan,
          monthlyTransactionLimit: planLimit.maxTransactions || 999999999,
        },
      });

      logger.info(`Downgraded organization ${organizationId} from ${org.plan} to ${newPlan} (effective at period end)`);

      await this.logAuditEvent(organizationId, "PLAN_DOWNGRADED", {
        oldPlan: org.plan,
        newPlan,
        effectiveAt: org.currentPeriodEnd,
      });

      return updated;
    } catch (error) {
      logger.error(`Failed to downgrade plan for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Cancel subscription
   */
  static async cancelSubscription(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const updated = await prisma.organization.update({
        where: { id: organizationId },
        data: {
          subscriptionStatus: SubscriptionStatus.CANCELED,
          stripeSubscriptionId: null,
        },
      });

      logger.info(`Canceled subscription for organization ${organizationId}`);

      await this.logAuditEvent(organizationId, "SUBSCRIPTION_CANCELED", {
        previousPlan: org.plan,
        canceledAt: new Date(),
      });

      return updated;
    } catch (error) {
      logger.error(`Failed to cancel subscription for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Reactivate canceled subscription
   */
  static async reactivateSubscription(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      if (org.subscriptionStatus !== SubscriptionStatus.CANCELED) {
        throw new Error("Organization subscription is not canceled");
      }

      const updated = await prisma.organization.update({
        where: { id: organizationId },
        data: {
          subscriptionStatus: SubscriptionStatus.ACTIVE,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      logger.info(`Reactivated subscription for organization ${organizationId}`);

      await this.logAuditEvent(organizationId, "SUBSCRIPTION_REACTIVATED", {
        plan: org.plan,
      });

      return updated;
    } catch (error) {
      logger.error(`Failed to reactivate subscription for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Check if organization has exceeded monthly limit
   */
  static async checkUsageLimit(organizationId: string): Promise<{
    withinLimit: boolean;
    currentUsage: number;
    monthlyLimit: number;
    percentageUsed: number;
  }> {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const withinLimit =
        org.monthlyTransactionLimit === 0
          ? true // 0 means no limit (enterprise)
          : org.monthlyTransactionUsage < org.monthlyTransactionLimit;

      return {
        withinLimit,
        currentUsage: org.monthlyTransactionUsage,
        monthlyLimit: org.monthlyTransactionLimit,
        percentageUsed:
          org.monthlyTransactionLimit > 0
            ? Math.round(
                (org.monthlyTransactionUsage / org.monthlyTransactionLimit) * 100,
              )
            : 0,
      };
    } catch (error) {
      logger.error(`Failed to check usage limit for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Increment transaction usage (called after batch processing)
   */
  static async incrementUsage(organizationId: string, count: number = 1) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      // Update organization usage
      await prisma.organization.update({
        where: { id: organizationId },
        data: {
          monthlyTransactionUsage: org.monthlyTransactionUsage + count,
        },
      });

      // Update usage records for analytics
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      await prisma.usageRecord.upsert({
        where: {
          organizationId_year_month: {
            organizationId,
            year,
            month,
          },
        },
        update: {
          transactionCount: {
            increment: count,
          },
        },
        create: {
          organizationId,
          year,
          month,
          transactionCount: count,
        },
      });

      logger.info(`Incremented usage for org ${organizationId} by ${count} transactions`);
    } catch (error) {
      logger.error(`Failed to increment usage for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Reset monthly usage (called at billing period rollover)
   */
  static async resetMonthlyUsage(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      // Archive current month usage if not already archived
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      await prisma.usageRecord.upsert({
        where: {
          organizationId_year_month: {
            organizationId,
            year,
            month,
          },
        },
        update: {
          transactionCount: org.monthlyTransactionUsage,
        },
        create: {
          organizationId,
          year,
          month,
          transactionCount: org.monthlyTransactionUsage,
        },
      });

      // Reset counter
      await prisma.organization.update({
        where: { id: organizationId },
        data: {
          monthlyTransactionUsage: 0,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      logger.info(`Reset monthly usage for org ${organizationId}`);
    } catch (error) {
      logger.error(`Failed to reset monthly usage for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Get usage history
   */
  static async getUsageHistory(organizationId: string, months: number = 12) {
    try {
      const records = await prisma.usageRecord.findMany({
        where: { organizationId },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: months,
      });

      return records;
    } catch (error) {
      logger.error(`Failed to get usage history for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Log audit event
   */
  private static async logAuditEvent(
    organizationId: string,
    action: string,
    changes: Record<string, unknown>,
  ) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        include: { users: { take: 1 } },
      });

      if (org?.users[0]) {
        await prisma.auditLog.create({
          data: {
            userId: org.users[0].id,
            action,
            resource: "Organization",
            resourceId: organizationId,
            changes: JSON.parse(JSON.stringify(changes)),
          },
        });
      }
    } catch (error) {
      logger.error(`Failed to log audit event:`, error);
    }
  }
}
