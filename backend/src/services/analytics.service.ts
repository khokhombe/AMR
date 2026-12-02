import { PrismaClient } from "@prisma/client";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Analytics Service
 * Tracks batch and payment statistics for dashboard analytics
 * Generates reports on payment success rates, provider performance, trends
 */

export class AnalyticsService {
  /**
   * Get dashboard overview statistics
   */
  static async getDashboardStats(userId?: string) {
    try {
      const where = userId ? { user: { id: userId } } : {};

      // Overall statistics
      const totalBatches = await prisma.batch.count({
        where,
      });

      const totalPayments = await prisma.payment.count({
        where: userId ? { batch: { userId } } : {},
      });

      const successfulPayments = await prisma.payment.count({
        where: {
          ...(userId && { batch: { userId } }),
          status: { in: ["CONFIRMED", "RECONCILED"] },
        },
      });

      const failedPayments = await prisma.payment.count({
        where: {
          ...(userId && { batch: { userId } }),
          status: "FAILED",
        },
      });

      // Total amount processed
      const amountResult = await prisma.payment.aggregate({
        _sum: { amount: true },
        where: userId ? { batch: { userId } } : {},
      });

      const totalAmount = parseFloat(
        (amountResult._sum.amount || 0).toString(),
      );

      const successAmount = (
        await prisma.payment.aggregate({
          _sum: { amount: true },
          where: {
            ...(userId && { batch: { userId } }),
            status: { in: ["CONFIRMED", "RECONCILED"] },
          },
        })
      )._sum.amount;

      const successRate =
        totalPayments > 0 ? (successfulPayments / totalPayments) * 100 : 0;

      return {
        totalBatches,
        totalPayments,
        successfulPayments,
        failedPayments,
        totalAmount: Math.round(totalAmount * 100) / 100,
        successAmount:
          Math.round(parseFloat(successAmount?.toString() || "0") * 100) / 100,
        successRate: Math.round(successRate * 100) / 100,
      };
    } catch (error) {
      logger.error(`Failed to get dashboard stats: ${error}`);
      throw error;
    }
  }

  /**
   * Get batch statistics
   */
  static async getBatchStats(batchId: string) {
    try {
      const batch = await prisma.batch.findUnique({
        where: { id: batchId },
        include: {
          payments: true,
        },
      });

      if (!batch) {
        throw new Error("Batch not found");
      }

      const payments = batch.payments;
      const total = payments.length;
      const successful = payments.filter(
        (p) => p.status === "CONFIRMED" || p.status === "RECONCILED",
      ).length;
      const failed = payments.filter((p) => p.status === "FAILED").length;
      const pending = payments.filter((p) => p.status === "PENDING").length;

      const totalAmount = payments.reduce(
        (sum, p) => sum + parseFloat(p.amount.toString()),
        0,
      );
      const successAmount = payments
        .filter((p) => p.status === "CONFIRMED" || p.status === "RECONCILED")
        .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0);

      return {
        batchId: batch.id,
        batchName: batch.name,
        status: batch.status,
        createdAt: batch.createdAt,
        totalPayments: total,
        successfulPayments: successful,
        failedPayments: failed,
        pendingPayments: pending,
        successRate: total > 0 ? (successful / total) * 100 : 0,
        totalAmount: Math.round(totalAmount * 100) / 100,
        successAmount: Math.round(successAmount * 100) / 100,
        averageAmount: Math.round((totalAmount / total) * 100) / 100,
      };
    } catch (error) {
      logger.error(`Failed to get batch stats: ${error}`);
      throw error;
    }
  }

  /**
   * Get provider comparison statistics
   */
  static async getProviderComparison(startDate?: Date, endDate?: Date) {
    try {
      const where: any = {};

      if (startDate && endDate) {
        where.createdAt = {
          gte: startDate,
          lte: endDate,
        };
      }

      const providers = await prisma.provider.findMany({
        include: {
          payments: {
            where,
          },
        },
      });

      const comparison = providers.map((provider) => {
        const payments = provider.payments;
        const total = payments.length;
        const successful = payments.filter(
          (p) => p.status === "CONFIRMED" || p.status === "RECONCILED",
        ).length;
        const failed = payments.filter((p) => p.status === "FAILED").length;

        const totalAmount = payments.reduce(
          (sum, p) => sum + parseFloat(p.amount.toString()),
          0,
        );

        const avgResponseTime = 0; // TODO: Get from health logs

        return {
          providerId: provider.id,
          providerName: provider.name,
          type: provider.type,
          totalPayments: total,
          successfulPayments: successful,
          failedPayments: failed,
          successRate: total > 0 ? (successful / total) * 100 : 0,
          totalAmount: Math.round(totalAmount * 100) / 100,
          avgResponseTime,
          status: provider.healthStatus,
        };
      });

      return comparison.sort((a, b) => b.totalPayments - a.totalPayments);
    } catch (error) {
      logger.error(`Failed to get provider comparison: ${error}`);
      throw error;
    }
  }

  /**
   * Get payment trends over time
   */
  static async getPaymentTrends(days: number = 30, userId?: string) {
    try {
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const payments = await prisma.payment.findMany({
        where: {
          createdAt: { gte: cutoffDate },
          ...(userId && { batch: { userId } }),
        },
        include: {
          batch: true,
        },
      });

      // Group by date
      const trendsByDate: {
        [date: string]: {
          total: number;
          successful: number;
          failed: number;
          totalAmount: number;
        };
      } = {};

      for (const payment of payments) {
        const date = payment.createdAt.toISOString().split("T")[0];

        if (!trendsByDate[date]) {
          trendsByDate[date] = {
            total: 0,
            successful: 0,
            failed: 0,
            totalAmount: 0,
          };
        }

        trendsByDate[date].total++;
        trendsByDate[date].totalAmount += parseFloat(payment.amount.toString());

        if (payment.status === "CONFIRMED" || payment.status === "RECONCILED") {
          trendsByDate[date].successful++;
        } else if (payment.status === "FAILED") {
          trendsByDate[date].failed++;
        }
      }

      // Convert to array and calculate rates
      const trends = Object.entries(trendsByDate)
        .map(([date, stats]) => ({
          date,
          ...stats,
          successRate:
            stats.total > 0
              ? Math.round((stats.successful / stats.total) * 100)
              : 0,
          totalAmount: Math.round(stats.totalAmount * 100) / 100,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return trends;
    } catch (error) {
      logger.error(`Failed to get payment trends: ${error}`);
      throw error;
    }
  }

  /**
   * Get hourly transaction breakdown
   */
  static async getHourlyBreakdown(date: Date = new Date(), userId?: string) {
    try {
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);

      const payments = await prisma.payment.findMany({
        where: {
          createdAt: {
            gte: dayStart,
            lte: dayEnd,
          },
          ...(userId && { batch: { userId } }),
        },
      });

      // Group by hour
      const hourly: {
        [hour: number]: {
          count: number;
          successful: number;
          failed: number;
          amount: number;
        };
      } = {};

      for (let i = 0; i < 24; i++) {
        hourly[i] = { count: 0, successful: 0, failed: 0, amount: 0 };
      }

      for (const payment of payments) {
        const hour = payment.createdAt.getHours();
        hourly[hour].count++;
        hourly[hour].amount += parseFloat(payment.amount.toString());

        if (payment.status === "CONFIRMED" || payment.status === "RECONCILED") {
          hourly[hour].successful++;
        } else if (payment.status === "FAILED") {
          hourly[hour].failed++;
        }
      }

      return Object.entries(hourly).map(([hour, stats]) => ({
        hour: parseInt(hour),
        transactions: stats.count,
        successful: stats.successful,
        failed: stats.failed,
        amount: Math.round(stats.amount * 100) / 100,
        successRate:
          stats.count > 0
            ? Math.round((stats.successful / stats.count) * 100)
            : 0,
      }));
    } catch (error) {
      logger.error(`Failed to get hourly breakdown: ${error}`);
      throw error;
    }
  }

  /**
   * Get top recipients
   */
  static async getTopRecipients(limit: number = 10, userId?: string) {
    try {
      const result = await prisma.payment.groupBy({
        by: ["recipientPhone"],
        _count: {
          id: true,
        },
        _sum: {
          amount: true,
        },
        where: userId ? { batch: { userId } } : {},
        orderBy: {
          _count: { id: "desc" },
        },
        take: limit,
      });

      return result.map((item) => ({
        phone: item.recipientPhone,
        transactionCount: item._count.id,
        totalAmount:
          Math.round(parseFloat((item._sum.amount || 0).toString()) * 100) /
          100,
      }));
    } catch (error) {
      logger.error(`Failed to get top recipients: ${error}`);
      throw error;
    }
  }

  /**
   * Get error breakdown
   */
  static async getErrorBreakdown(userId?: string) {
    try {
      const failedPayments = await prisma.payment.groupBy({
        by: ["failureReason"],
        _count: {
          id: true,
        },
        where: {
          status: "FAILED",
          ...(userId && { batch: { userId } }),
        },
        orderBy: {
          _count: { id: "desc" },
        },
      });

      return failedPayments.map((item) => ({
        reason: item.failureReason || "Unknown",
        count: item._count.id,
      }));
    } catch (error) {
      logger.error(`Failed to get error breakdown: ${error}`);
      throw error;
    }
  }

  /**
   * Generate comprehensive analytics report
   */
  static async generateReport(startDate: Date, endDate: Date, userId?: string) {
    try {
      const dashboardStats = await this.getDashboardStats(userId);
      const providerComparison = await this.getProviderComparison(
        startDate,
        endDate,
      );
      const paymentTrends = await this.getPaymentTrends(
        Math.ceil(
          (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
        ),
        userId,
      );
      const errorBreakdown = await this.getErrorBreakdown(userId);
      const topRecipients = await this.getTopRecipients(10, userId);

      return {
        period: {
          startDate,
          endDate,
        },
        dashboardStats,
        providerComparison,
        paymentTrends,
        errorBreakdown,
        topRecipients,
        generatedAt: new Date(),
      };
    } catch (error) {
      logger.error(`Failed to generate analytics report: ${error}`);
      throw error;
    }
  }
}

export default AnalyticsService;
