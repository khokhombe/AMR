import {
  PrismaClient,
  InvoiceStatus,
  SubscriptionPlan,
} from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";
import { logger } from "@/utils/logger";
import { emailService } from "@/services/email-service";

const prisma = new PrismaClient();

/**
 * Billing Service
 * Handles invoice generation, payment processing, and billing management.
 * Uses PlanLimit table from DB instead of hardcoded prices.
 */
export class BillingService {
  /**
   * Get plan price from PlanLimit table
   */
  static async getPlanPrice(plan: SubscriptionPlan): Promise<Decimal> {
    const planLimit = await prisma.planLimit.findUnique({
      where: { plan },
    });
    if (!planLimit) {
      throw new Error(`Plan limit not found for plan ${plan}`);
    }
    return planLimit.priceMonthly;
  }

  /**
   * Generate invoice for subscription
   */
  static async generateInvoice(
    organizationId: string,
    amount: Decimal,
    description: string,
    dueDate?: Date,
  ) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      // Check for duplicate invoice (same org, same description, same month)
      const existingInvoice = await prisma.invoice.findFirst({
        where: {
          organizationId,
          description,
          status: { in: [InvoiceStatus.DRAFT, InvoiceStatus.PENDING] },
        },
      });

      if (existingInvoice) {
        logger.info(
          `Invoice already exists for org ${organizationId}: ${existingInvoice.invoiceNumber}`,
        );
        return existingInvoice;
      }

      // Generate sequential invoice number: INV-YYYYMM-ORGID-NNN
      const now = new Date();
      const monthStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
      const invoiceCount = await prisma.invoice.count({
        where: {
          organizationId,
          invoiceNumber: { startsWith: `INV-${monthStr}` },
        },
      });
      const invoiceNumber = `INV-${monthStr}-${organizationId.substring(0, 6)}-${String(invoiceCount + 1).padStart(3, "0")}`;

      const invoice = await prisma.invoice.create({
        data: {
          organizationId,
          invoiceNumber,
          amount,
          description,
          status: InvoiceStatus.DRAFT,
          dueDate: dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          itemizedCharges: JSON.stringify([
            {
              description: description,
              amount: amount.toNumber(),
              period: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
            },
          ]),
        },
      });

      logger.info(`Generated invoice ${invoice.invoiceNumber} for org ${organizationId}`);
      return invoice;
    } catch (error) {
      logger.error(`Failed to generate invoice for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Mark invoice as sent/pending and send email
   */
  static async sendInvoice(invoiceId: string) {
    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          organization: {
            include: {
              users: {
                take: 1,
              },
            },
          },
        },
      });

      if (!invoice) {
        throw new Error(`Invoice ${invoiceId} not found`);
      }

      const updated = await prisma.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.PENDING },
      });

      // Send invoice email to organization owner/first user
      const primaryUser = invoice.organization?.users[0];
      if (primaryUser) {
        try {
          await emailService.sendInvoiceEmail(primaryUser.email, {
            invoiceNumber: invoice.invoiceNumber,
            amount: invoice.amount.toNumber(),
            dueDate: invoice.dueDate?.toISOString() || new Date().toISOString(),
            organizationName: invoice.organization?.name || "Your Organization",
          });
        } catch (emailError) {
          logger.warn(`Failed to send invoice email: ${emailError}`);
        }
      }

      logger.info(`Sent invoice ${invoiceId} to organization`);
      return updated;
    } catch (error) {
      logger.error(`Failed to send invoice ${invoiceId}:`, error);
      throw error;
    }
  }

  /**
   * Record payment received
   */
  static async recordPayment(invoiceId: string, paidAmount: Decimal) {
    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
      });

      if (!invoice) {
        throw new Error(`Invoice ${invoiceId} not found`);
      }

      if (paidAmount.lt(invoice.amount)) {
        throw new Error(
          `Partial payment not allowed. Expected: ${invoice.amount}, received: ${paidAmount}`,
        );
      }

      const updated = await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.PAID,
          paidAt: new Date(),
        },
      });

      logger.info(`Recorded payment for invoice ${invoiceId}`);

      // Reactivate subscription if it was past due
      if (invoice.organizationId) {
        await prisma.organization.update({
          where: { id: invoice.organizationId },
          data: { subscriptionStatus: "ACTIVE" },
        });
      }

      return updated;
    } catch (error) {
      logger.error(`Failed to record payment for invoice ${invoiceId}:`, error);
      throw error;
    }
  }

  /**
   * Get invoices for organization
   */
  static async getInvoices(organizationId: string, limit: number = 50) {
    try {
      const invoices = await prisma.invoice.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        take: limit,
      });

      return invoices;
    } catch (error) {
      logger.error(`Failed to get invoices for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Get invoice details
   */
  static async getInvoiceDetails(invoiceId: string) {
    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
              plan: true,
            },
          },
        },
      });

      if (!invoice) {
        throw new Error(`Invoice ${invoiceId} not found`);
      }

      return invoice;
    } catch (error) {
      logger.error(`Failed to get invoice details for ${invoiceId}:`, error);
      throw error;
    }
  }

  /**
   * Calculate plan cost for billing period (reads from PlanLimit table)
   */
  static async calculatePlanCost(
    plan: SubscriptionPlan,
    billingPeriodDays: number = 30,
  ): Promise<Decimal> {
    const monthlyPrice = await this.getPlanPrice(plan);
    const dailyRate = monthlyPrice.dividedBy(30);
    const totalCost = dailyRate.times(billingPeriodDays);
    return new Decimal(totalCost.toFixed(2));
  }

  /**
   * Generate monthly invoice for subscription
   */
  static async generateMonthlyInvoice(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      // Skip if FREE tier
      if (org.plan === "FREE") {
        logger.info(`Skipping invoice generation for FREE tier org ${organizationId}`);
        return null;
      }

      const amount = await this.calculatePlanCost(org.plan);
      const now = new Date();
      const description = `${org.plan} plan subscription - ${now.toLocaleDateString("en-US", { year: "numeric", month: "long" })}`;

      const invoice = await this.generateInvoice(
        organizationId,
        amount,
        description,
      );

      const sentInvoice = await this.sendInvoice(invoice.id);

      logger.info(`Generated monthly invoice for org ${organizationId}: ${invoice.invoiceNumber}`);
      return sentInvoice;
    } catch (error) {
      logger.error(`Failed to generate monthly invoice for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Get billing summary for organization
   */
  static async getBillingSummary(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const planLimit = await prisma.planLimit.findUnique({
        where: { plan: org.plan },
      });

      const paidInvoices = await prisma.invoice.findMany({
        where: {
          organizationId,
          status: InvoiceStatus.PAID,
        },
      });

      const pendingInvoices = await prisma.invoice.findMany({
        where: {
          organizationId,
          status: InvoiceStatus.PENDING,
        },
      });

      const totalPaid = paidInvoices.reduce(
        (sum, inv) => sum.plus(inv.amount),
        new Decimal(0),
      );

      const totalPending = pendingInvoices.reduce(
        (sum, inv) => sum.plus(inv.amount),
        new Decimal(0),
      );

      return {
        currentPlan: org.plan,
        subscriptionStatus: org.subscriptionStatus,
        monthlyPrice: planLimit?.priceMonthly?.toNumber() || 0,
        monthlyLimit: org.monthlyTransactionLimit,
        monthlyUsage: org.monthlyTransactionUsage,
        usagePercentage:
          org.monthlyTransactionLimit > 0
            ? Math.round((org.monthlyTransactionUsage / org.monthlyTransactionLimit) * 100)
            : 0,
        totalPaid: totalPaid.toNumber(),
        totalPending: totalPending.toNumber(),
        invoiceCount: {
          paid: paidInvoices.length,
          pending: pendingInvoices.length,
        },
        currentPeriodStart: org.currentPeriodStart,
        currentPeriodEnd: org.currentPeriodEnd,
        nextBillingDate: org.currentPeriodEnd,
      };
    } catch (error) {
      logger.error(`Failed to get billing summary for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Handle failed payment (set status to FAILED)
   */
  static async markPaymentFailed(invoiceId: string, reason: string) {
    try {
      const invoice = await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.FAILED,
        },
      });

      logger.warn(`Marked invoice ${invoiceId} as failed: ${reason}`);

      // Update organization subscription status
      if (invoice.organizationId) {
        await prisma.organization.update({
          where: { id: invoice.organizationId },
          data: { subscriptionStatus: "PAST_DUE" },
        });
      }

      return invoice;
    } catch (error) {
      logger.error(`Failed to mark invoice ${invoiceId} as failed:`, error);
      throw error;
    }
  }

  /**
   * Get cost breakdown for organization
   */
  static async getCostBreakdown(organizationId: string) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          invoices: {
            where: { status: InvoiceStatus.PAID },
            orderBy: { paidAt: "desc" },
          },
        },
      });

      if (!org) {
        throw new Error(`Organization ${organizationId} not found`);
      }

      const planLimit = await prisma.planLimit.findUnique({
        where: { plan: org.plan },
      });

      const monthlyRecurringCost = planLimit?.priceMonthly || new Decimal(0);

      const costPerTransaction =
        org.invoices.length > 0 && org.monthlyTransactionUsage > 0
          ? org.invoices[0].amount.dividedBy(org.monthlyTransactionUsage)
          : new Decimal(0);

      return {
        plan: org.plan,
        monthlyRecurringCost: monthlyRecurringCost.toNumber(),
        transactionsThisMonth: org.monthlyTransactionUsage,
        costPerTransaction: costPerTransaction.toFixed(4),
        monthlyLimit: org.monthlyTransactionLimit,
        percentageOfLimit:
          org.monthlyTransactionLimit > 0
            ? Math.round(
                (org.monthlyTransactionUsage / org.monthlyTransactionLimit) * 100,
              )
            : 0,
      };
    } catch (error) {
      logger.error(`Failed to get cost breakdown for org ${organizationId}:`, error);
      throw error;
    }
  }

  /**
   * Auto-generate invoices for all paid plans (called by cron/scheduler)
   */
  static async generateAllMonthlyInvoices() {
    try {
      const paidOrgs = await prisma.organization.findMany({
        where: {
          plan: { not: "FREE" as SubscriptionPlan },
          subscriptionStatus: "ACTIVE",
        },
      });

      const results = [];
      for (const org of paidOrgs) {
        try {
          const invoice = await this.generateMonthlyInvoice(org.id);
          if (invoice) {
            results.push({ orgId: org.id, invoiceId: invoice.id, status: "success" });
          }
        } catch (error) {
          logger.error(`Failed to generate invoice for org ${org.id}:`, error);
          results.push({ orgId: org.id, status: "failed", error: (error as Error).message });
        }
      }

      logger.info(`Generated invoices for ${results.filter((r) => r.status === "success").length}/${paidOrgs.length} organizations`);
      return results;
    } catch (error) {
      logger.error("Failed to generate all monthly invoices:", error);
      throw error;
    }
  }
}
