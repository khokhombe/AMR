import prisma from "@/config/db";
import { Decimal } from "@prisma/client/runtime/library";
import { logger } from "@/utils/logger";

/**
 * Service for generating activity dashboards and analytics
 */
export const analyticsService = {
  /**
   * Get system overview statistics
   */
  async getSystemOverview() {
    const [
      totalUsers,
      totalBatches,
      totalPayments,
      activeUsers,
      recentBatches,
      failedPayments,
      pendingPayments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.batch.count(),
      prisma.payment.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.batch.count({
        where: {
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.payment.count({ where: { status: "FAILED" } }),
      prisma.payment.count({ where: { status: "PENDING" } }),
    ]);

    return {
      totalUsers,
      totalBatches,
      totalPayments,
      activeUsers,
      recentBatchesThisWeek: recentBatches,
      failedPayments,
      pendingPayments,
    };
  },

  /**
   * Get user activity for the last N days
   */
  async getUserActivity(days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const activityByDay = await prisma.auditLog.groupBy({
      by: ["createdAt"],
      where: {
        createdAt: { gte: startDate },
      },
      _count: true,
    });

    return activityByDay;
  },

  /**
   * Get batch processing metrics
   */
  async getBatchMetrics() {
    const batches = await prisma.batch.findMany({
      select: {
        id: true,
        name: true,
        status: true,
        totalCount: true,
        successCount: true,
        failureCount: true,
        createdAt: true,
      },
    });

    const metrics = {
      totalBatches: batches.length,
      successRate: 0,
      averageProcessingTime: 0,
      totalItemsProcessed: 0,
      totalSuccessful: 0,
      totalFailed: 0,
    };

    if (batches.length > 0) {
      metrics.totalItemsProcessed = batches.reduce(
        (sum: number, b: any) => sum + b.totalCount,
        0,
      );
      metrics.totalSuccessful = batches.reduce(
        (sum: number, b: any) => sum + b.successCount,
        0,
      );
      metrics.totalFailed = batches.reduce(
        (sum: number, b: any) => sum + b.failureCount,
        0,
      );
      metrics.successRate =
        metrics.totalItemsProcessed > 0
          ? (metrics.totalSuccessful / metrics.totalItemsProcessed) * 100
          : 0;
    }

    return metrics;
  },

  /**
   * Get payment status distribution
   */
  async getPaymentDistribution() {
    const distribution = await prisma.payment.groupBy({
      by: ["status"],
      _count: true,
    });

    return distribution.reduce(
      (acc: Record<string, number>, item: any) => {
        acc[item.status] = item._count;
        return acc;
      },
      {} as Record<string, number>,
    );
  },

  /**
   * Get recent activity (last N actions)
   */
  async getRecentActivity(limit: number = 50) {
    return prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  },

  /**
   * Get top performing users (by number of actions)
   */
  async getTopUsers(limit: number = 10) {
    const topUsers = await prisma.auditLog.groupBy({
      by: ["userId"],
      where: { userId: { not: null } },
      _count: true,
      orderBy: { _count: { userId: "desc" } },
      take: limit,
    });

    const userIds = topUsers
      .map((u: any) => u.userId)
      .filter((id: any) => id !== null) as string[];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    return topUsers.map((entry: any) => ({
      user: users.find((u: any) => u.id === entry.userId),
      actionCount: entry._count,
    }));
  },

  /**
   * Get error rate over time
   */
  async getErrorRate(days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const errorActions = [
      "BATCH_FAILED",
      "PAYMENT_FAILED",
      "RECONCILIATION_ERROR",
    ];

    const totalActions = await prisma.auditLog.count({
      where: { createdAt: { gte: startDate } },
    });

    const errorCount = await prisma.auditLog.count({
      where: {
        createdAt: { gte: startDate },
        action: { in: errorActions },
      },
    });

    return {
      totalActions,
      errorCount,
      errorRate: totalActions > 0 ? (errorCount / totalActions) * 100 : 0,
    };
  },

  /**
   * Get reconciliation metrics
   */
  async getReconciliationMetrics() {
    const [total, discrepancies] = await Promise.all([
      prisma.reconciliation.count(),
      prisma.reconciliation.count({ where: { status: "DISCREPANCY" } }),
    ]);

    return {
      totalReconciliations: total,
      discrepanciesCount: discrepancies,
      resolvedCount: total - discrepancies,
      resolutionRate: total > 0 ? ((total - discrepancies) / total) * 100 : 0,
    };
  },

  /**
   * Get dashboard data for admin
   */
  async getAdminDashboard() {
    const [
      overview,
      batchMetrics,
      paymentDistribution,
      reconciliationMetrics,
      recentActivity,
      errorRate,
    ] = await Promise.all([
      this.getSystemOverview(),
      this.getBatchMetrics(),
      this.getPaymentDistribution(),
      this.getReconciliationMetrics(),
      this.getRecentActivity(20),
      this.getErrorRate(),
    ]);

    return {
      overview,
      batchMetrics,
      paymentDistribution,
      reconciliationMetrics,
      recentActivity,
      errorRate,
      generatedAt: new Date(),
    };
  },
};
