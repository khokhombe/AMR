import { PrismaClient } from "@prisma/client";
import { logger } from "@/utils/logger";
import ProviderManagementService from "./provider-management.service";

const prisma = new PrismaClient();

/**
 * Provider Health Monitoring Service
 * Tracks provider uptime, response times, and success rates
 * Runs background health checks every 5 minutes
 */

export class ProviderHealthService {
  private static readonly HEALTH_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes
  private static readonly DEGRADED_THRESHOLD = 5; // % of failures to mark degraded
  private static readonly DOWN_THRESHOLD = 25; // % of failures to mark down
  private healthCheckJob: NodeJS.Timeout | null = null;

  /**
   * Start background health monitoring
   */
  static startHealthMonitoring() {
    if (this.healthCheckJob) {
      logger.warn("Health monitoring already running");
      return;
    }

    logger.info("Starting provider health monitoring");

    // Run immediately, then every 5 minutes
    this.runHealthChecks();
    this.healthCheckJob = setInterval(
      () => this.runHealthChecks(),
      this.HEALTH_CHECK_INTERVAL,
    );
  }

  /**
   * Stop background health monitoring
   */
  static stopHealthMonitoring() {
    if (this.healthCheckJob) {
      clearInterval(this.healthCheckJob);
      this.healthCheckJob = null;
      logger.info("Provider health monitoring stopped");
    }
  }

  /**
   * Run health checks for all enabled providers
   */
  private static async runHealthChecks() {
    try {
      const providers = await prisma.provider.findMany({
        where: { enabled: true },
      });

      logger.info(`Running health checks for ${providers.length} providers`);

      for (const provider of providers) {
        await this.checkProviderHealth(provider.id);
      }
    } catch (error) {
      logger.error(`Health check run failed: ${error}`);
    }
  }

  /**
   * Check health of a single provider
   */
  static async checkProviderHealth(providerId: string) {
    try {
      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      if (!provider) {
        logger.warn(`Provider not found: ${providerId}`);
        return;
      }

      // Get recent payment success rate
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentPayments = await prisma.payment.findMany({
        where: {
          providerId,
          createdAt: { gte: oneDayAgo },
        },
        select: {
          status: true,
          processedAt: true,
          createdAt: true,
        },
      });

      if (recentPayments.length === 0) {
        // No recent activity - mark as unknown
        await ProviderManagementService.recordHealthCheck(
          providerId,
          "healthy",
          {
            successRate: 100,
            uptime: 100,
            successCount: 0,
            failureCount: 0,
          },
        );
        return;
      }

      // Calculate metrics
      const successCount = recentPayments.filter(
        (p) => p.status === "CONFIRMED" || p.status === "RECONCILED",
      ).length;
      const failureCount = recentPayments.filter(
        (p) => p.status === "FAILED",
      ).length;
      const successRate = (successCount / recentPayments.length) * 100;

      // Calculate average response time
      const responseTimes = recentPayments
        .filter((p) => p.processedAt)
        .map((p) => {
          const time = p.processedAt!.getTime() - p.createdAt.getTime();
          return time;
        });
      const avgResponseTime =
        responseTimes.length > 0
          ? responseTimes.reduce((a, b) => a + b) / responseTimes.length
          : 0;

      // Determine health status
      let status: "healthy" | "degraded" | "down";
      if (successRate >= 100 - this.DEGRADED_THRESHOLD) {
        status = "healthy";
      } else if (successRate >= 100 - this.DOWN_THRESHOLD) {
        status = "degraded";
      } else {
        status = "down";
      }

      // Record health check
      await ProviderManagementService.recordHealthCheck(providerId, status, {
        responseTime: Math.round(avgResponseTime),
        successRate: Math.round(successRate * 100) / 100,
        successCount,
        failureCount,
        uptime: Math.round(successRate),
      });

      logger.info(
        `Health check for ${provider.name}: ${status} (${successRate.toFixed(2)}%)`,
      );
    } catch (error) {
      logger.error(`Health check failed for ${providerId}: ${error}`);
    }
  }

  /**
   * Get aggregated health for dashboard
   */
  static async getAggregatedHealth() {
    try {
      const providers = await prisma.provider.findMany({
        where: { enabled: true },
        include: {
          healthLogs: {
            take: 1,
            orderBy: { timestamp: "desc" },
          },
        },
      });

      const totalProviders = providers.length;
      const healthyProviders = providers.filter(
        (p) => p.healthStatus === "HEALTHY",
      ).length;
      const degradedProviders = providers.filter(
        (p) => p.healthStatus === "DEGRADED",
      ).length;
      const downProviders = providers.filter(
        (p) => p.healthStatus === "DOWN" || p.healthStatus === "OFFLINE",
      ).length;

      const avgSuccessRate =
        providers.reduce((sum, p) => {
          const latestLog = p.healthLogs[0];
          return sum + (latestLog?.successRate || 100);
        }, 0) / totalProviders;

      const avgResponseTime =
        providers.reduce((sum, p) => {
          const latestLog = p.healthLogs[0];
          return sum + (latestLog?.responseTime || 0);
        }, 0) / totalProviders;

      return {
        totalProviders,
        healthyProviders,
        degradedProviders,
        downProviders,
        overallStatus:
          downProviders > 0
            ? "down"
            : degradedProviders > 0
              ? "degraded"
              : "healthy",
        avgSuccessRate: Math.round(avgSuccessRate * 100) / 100,
        avgResponseTime: Math.round(avgResponseTime),
        providers: providers.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          status: p.healthStatus,
          isDefault: p.isDefault,
          lastHealthCheck: p.lastHealthCheck,
          successRate: p.healthLogs[0]?.successRate || 0,
          responseTime: p.healthLogs[0]?.responseTime || 0,
        })),
      };
    } catch (error) {
      logger.error(`Failed to get aggregated health: ${error}`);
      throw error;
    }
  }

  /**
   * Get alerts for providers that need attention
   */
  static async getAlerts() {
    try {
      const alerts = [];

      const providers = await prisma.provider.findMany({
        include: {
          healthLogs: {
            take: 1,
            orderBy: { timestamp: "desc" },
          },
        },
      });

      for (const provider of providers) {
        if (provider.healthStatus === "DOWN") {
          alerts.push({
            type: "CRITICAL",
            providerId: provider.id,
            providerName: provider.name,
            message: `Provider ${provider.name} is DOWN`,
            timestamp: new Date(),
            actionUrl: `/admin/providers/${provider.id}`,
          });
        } else if (provider.healthStatus === "DEGRADED") {
          const latestLog = provider.healthLogs[0];
          alerts.push({
            type: "WARNING",
            providerId: provider.id,
            providerName: provider.name,
            message: `Provider ${provider.name} is DEGRADED (${latestLog?.successRate || 0}% success rate)`,
            timestamp: new Date(),
            actionUrl: `/admin/providers/${provider.id}`,
          });
        }
      }

      // Check for recent failures in last hour
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentFailures = await prisma.payment.findMany({
        where: {
          status: "FAILED",
          createdAt: { gte: oneHourAgo },
        },
        include: {
          provider: true,
        },
      });

      if (recentFailures.length > 10) {
        alerts.push({
          type: "WARNING",
          providerId: null,
          providerName: "System",
          message: `${recentFailures.length} payment failures in the last hour`,
          timestamp: new Date(),
          actionUrl: "/admin/reports?filter=failed",
        });
      }

      return alerts;
    } catch (error) {
      logger.error(`Failed to get alerts: ${error}`);
      throw error;
    }
  }

  /**
   * Get provider performance trends
   */
  static async getPerformanceTrends(providerId: string, daysBack: number = 7) {
    try {
      const cutoffTime = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);

      const logs = await prisma.providerHealthLog.findMany({
        where: {
          providerId,
          timestamp: { gte: cutoffTime },
        },
        orderBy: { timestamp: "asc" },
      });

      // Group by hour
      const hourlyTrends: {
        [key: string]: { successRates: number[]; responseTimes: number[] };
      } = {};

      for (const log of logs) {
        const hourKey = new Date(log.timestamp).toISOString().slice(0, 13);

        if (!hourlyTrends[hourKey]) {
          hourlyTrends[hourKey] = { successRates: [], responseTimes: [] };
        }

        hourlyTrends[hourKey].successRates.push(log.successRate);
        hourlyTrends[hourKey].responseTimes.push(log.responseTime || 0);
      }

      // Calculate averages
      const trends = Object.entries(hourlyTrends).map(
        ([hour, { successRates, responseTimes }]) => ({
          hour,
          avgSuccessRate:
            successRates.reduce((a, b) => a + b, 0) / successRates.length,
          avgResponseTime:
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
          dataPoints: successRates.length,
        }),
      );

      return trends;
    } catch (error) {
      logger.error(`Failed to get performance trends: ${error}`);
      throw error;
    }
  }
}

export default ProviderHealthService;
