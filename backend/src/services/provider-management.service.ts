import { PrismaClient } from "@prisma/client";
import { logger } from "@/utils/logger";
import { encrypt, decrypt, maskSensitiveValue } from "@/utils/encryption";
import { auditLogger } from "@/services/audit-logger.service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";

const prisma = new PrismaClient();

/**
 * Provider Management Service
 * Handles multi-provider setup, health monitoring, and failover logic
 * Integrates encryption for credential protection and audit logging
 */

export class ProviderManagementService {
  /**
   * Create a new provider
   * Credentials are encrypted before storage
   */
  static async createProvider(data: {
    type: string;
    name: string;
    apiUrl: string;
    credentials: Record<string, any>;
    webhookSecret?: string;
    webhookUrl?: string;
    description?: string;
    logoUrl?: string;
    supportedCountries?: string[];
  }) {
    try {
      // Encrypt credentials before storage
      const encryptedCredentials = encrypt(JSON.stringify(data.credentials));
      const encryptedWebhookSecret = data.webhookSecret
        ? encrypt(data.webhookSecret)
        : null;

      const provider = await prisma.provider.create({
        data: {
          type: data.type,
          name: data.name,
          apiUrl: data.apiUrl,
          credentials: encryptedCredentials,
          webhookSecret: encryptedWebhookSecret,
          webhookUrl: data.webhookUrl,
          description: data.description,
          logoUrl: data.logoUrl,
          supportedCountries: data.supportedCountries || [],
          enabled: true,
          healthStatus: "UNKNOWN",
        },
      });

      // Audit log
      await auditLogger.log({
        action: "PROVIDER_CREDENTIAL_CREATED",
        userId: "system", // Set by caller
        resourceType: "Provider",
        resourceId: provider.id,
        severity: "critical",
        details: { providerName: provider.name, providerType: provider.type },
      });

      logger.info(`Provider created: ${provider.id} (${provider.name})`);
      return {
        ...provider,
        credentials: maskSensitiveValue(JSON.stringify(data.credentials)),
      };
    } catch (error) {
      logger.error(`Failed to create provider: ${error}`);
      throw error;
    }
  }

  /**
   * Get all providers with health info
   */
  static async getAllProviders() {
    try {
      const providers = await prisma.provider.findMany({
        include: {
          healthLogs: {
            take: 1,
            orderBy: { timestamp: "desc" },
          },
          settings: true,
        },
      });

      return providers;
    } catch (error) {
      logger.error(`Failed to fetch providers: ${error}`);
      throw error;
    }
  }

  /**
   * Get provider by ID
   */
  static async getProviderById(providerId: string) {
    try {
      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
        include: {
          healthLogs: {
            orderBy: { timestamp: "desc" },
            take: 100,
          },
          settings: true,
        },
      });

      return provider;
    } catch (error) {
      logger.error(`Failed to fetch provider ${providerId}: ${error}`);
      throw error;
    }
  }

  /**
   * Update provider configuration
   */
  static async updateProvider(
    providerId: string,
    data: {
      name?: string;
      apiUrl?: string;
      credentials?: Record<string, any>;
      webhookUrl?: string;
      enabled?: boolean;
      isDefault?: boolean;
      description?: string;
    },
  ) {
    try {
      const provider = await prisma.provider.update({
        where: { id: providerId },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.apiUrl && { apiUrl: data.apiUrl }),
          ...(data.credentials && { credentials: data.credentials }),
          ...(data.webhookUrl && { webhookUrl: data.webhookUrl }),
          ...(data.enabled !== undefined && { enabled: data.enabled }),
          ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
          ...(data.description && { description: data.description }),
          updatedAt: new Date(),
        },
      });

      logger.info(`Provider updated: ${providerId}`);
      return provider;
    } catch (error) {
      logger.error(`Failed to update provider ${providerId}: ${error}`);
      throw error;
    }
  }

  /**
   * Delete provider
   */
  static async deleteProvider(providerId: string) {
    try {
      await prisma.provider.delete({
        where: { id: providerId },
      });

      logger.info(`Provider deleted: ${providerId}`);
      return { success: true };
    } catch (error) {
      logger.error(`Failed to delete provider ${providerId}: ${error}`);
      throw error;
    }
  }

  /**
   * Set provider as default/primary
   */
  static async setPrimaryProvider(providerId: string) {
    try {
      // Clear previous defaults
      await prisma.provider.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });

      // Set new default
      const provider = await prisma.provider.update({
        where: { id: providerId },
        data: { isDefault: true },
      });

      logger.info(`Primary provider set: ${providerId}`);
      return provider;
    } catch (error) {
      logger.error(`Failed to set primary provider: ${error}`);
      throw error;
    }
  }

  /**
   * Get provider settings
   */
  static async getProviderSettings(providerId: string) {
    try {
      const settings = await prisma.providerSetting.findMany({
        where: { providerId },
      });

      return settings;
    } catch (error) {
      logger.error(`Failed to fetch provider settings: ${error}`);
      throw error;
    }
  }

  /**
   * Set provider setting
   */
  static async setProviderSetting(
    providerId: string,
    key: string,
    value: string,
    options?: { description?: string; isSecret?: boolean },
  ) {
    try {
      const setting = await prisma.providerSetting.upsert({
        where: { providerId_key: { providerId, key } },
        create: {
          providerId,
          key,
          value,
          description: options?.description,
          isSecret: options?.isSecret || false,
        },
        update: {
          value,
          description: options?.description,
          isSecret: options?.isSecret || false,
        },
      });

      logger.info(`Provider setting updated: ${providerId}/${key}`);
      return setting;
    } catch (error) {
      logger.error(`Failed to set provider setting: ${error}`);
      throw error;
    }
  }

  /**
   * Record health check result
   */
  static async recordHealthCheck(
    providerId: string,
    status: "healthy" | "degraded" | "down",
    metrics: {
      responseTime?: number;
      successCount?: number;
      failureCount?: number;
      uptime?: number;
      successRate?: number;
    },
  ) {
    try {
      const healthLog = await prisma.providerHealthLog.create({
        data: {
          providerId,
          status,
          responseTime: metrics.responseTime,
          successCount: metrics.successCount || 0,
          failureCount: metrics.failureCount || 0,
          uptime: metrics.uptime || 100,
          successRate: metrics.successRate || 100,
        },
      });

      // Update provider's health status
      await prisma.provider.update({
        where: { id: providerId },
        data: {
          healthStatus: status.toUpperCase(),
          lastHealthCheck: new Date(),
        },
      });

      logger.info(
        `Health check recorded for ${providerId}: ${status} (uptime: ${metrics.uptime}%)`,
      );
      return healthLog;
    } catch (error) {
      logger.error(`Failed to record health check: ${error}`);
      throw error;
    }
  }

  /**
   * Get provider health history
   */
  static async getHealthHistory(providerId: string, hoursBack: number = 24) {
    try {
      const cutoffTime = new Date(Date.now() - hoursBack * 60 * 60 * 1000);

      const healthLogs = await prisma.providerHealthLog.findMany({
        where: {
          providerId,
          timestamp: { gte: cutoffTime },
        },
        orderBy: { timestamp: "asc" },
      });

      // Calculate aggregate metrics
      const totalEntries = healthLogs.length;
      const healthyCount = healthLogs.filter(
        (h) => h.status === "healthy",
      ).length;
      const degradedCount = healthLogs.filter(
        (h) => h.status === "degraded",
      ).length;
      const downCount = healthLogs.filter((h) => h.status === "down").length;

      const avgResponseTime =
        healthLogs.reduce((sum, h) => sum + (h.responseTime || 0), 0) /
        totalEntries;
      const avgSuccessRate =
        healthLogs.reduce((sum, h) => sum + h.successRate, 0) / totalEntries;

      return {
        logs: healthLogs,
        summary: {
          totalEntries,
          healthyCount,
          degradedCount,
          downCount,
          healthPercentage: (healthyCount / totalEntries) * 100,
          avgResponseTime: Math.round(avgResponseTime),
          avgSuccessRate: Math.round(avgSuccessRate * 100) / 100,
        },
      };
    } catch (error) {
      logger.error(`Failed to get health history: ${error}`);
      throw error;
    }
  }

  /**
   * Get active providers (enabled and healthy)
   */
  static async getActiveProviders() {
    try {
      const providers = await prisma.provider.findMany({
        where: {
          enabled: true,
          healthStatus: "HEALTHY",
        },
        orderBy: { isDefault: "desc" },
      });

      return providers;
    } catch (error) {
      logger.error(`Failed to fetch active providers: ${error}`);
      throw error;
    }
  }

  /**
   * Get primary provider (for failover)
   */
  static async getPrimaryProvider() {
    try {
      const provider = await prisma.provider.findFirst({
        where: {
          isDefault: true,
          enabled: true,
        },
      });

      if (!provider) {
        // Fallback: get first enabled provider
        return await prisma.provider.findFirst({
          where: { enabled: true },
          orderBy: { createdAt: "asc" },
        });
      }

      return provider;
    } catch (error) {
      logger.error(`Failed to get primary provider: ${error}`);
      throw error;
    }
  }

  /**
   * Test provider connection
   */
  static async testConnection(providerId: string) {
    try {
      const provider = await this.getProviderById(providerId);
      if (!provider) {
        throw new Error("Provider not found");
      }

      // TODO: Implement actual connection test based on provider type
      // For now, return mock response
      const startTime = Date.now();

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 100));

      const responseTime = Date.now() - startTime;
      const status = responseTime < 1000 ? "healthy" : "degraded";

      // Record the health check
      await this.recordHealthCheck(providerId, status as any, {
        responseTime,
        successRate: 100,
        uptime: 100,
      });

      return {
        success: true,
        status,
        responseTime,
        message: "Provider connection successful",
      };
    } catch (error) {
      logger.error(`Failed to test provider connection: ${error}`);
      return {
        success: false,
        status: "down",
        error: (error as any).message,
      };
    }
  }

  /**
   * Get provider statistics
   */
  static async getProviderStats(providerId: string) {
    try {
      const payments = await prisma.payment.findMany({
        where: { providerId },
      });

      const totalPayments = payments.length;
      const successfulPayments = payments.filter(
        (p) => p.status === "CONFIRMED" || p.status === "RECONCILED",
      ).length;
      const failedPayments = payments.filter(
        (p) => p.status === "FAILED",
      ).length;

      const totalAmount = payments.reduce(
        (sum, p) => sum + parseFloat(p.amount.toString()),
        0,
      );
      const successAmount = payments
        .filter((p) => p.status === "CONFIRMED" || p.status === "RECONCILED")
        .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0);

      return {
        totalPayments,
        successfulPayments,
        failedPayments,
        successRate:
          totalPayments > 0 ? (successfulPayments / totalPayments) * 100 : 0,
        totalAmount,
        successAmount,
      };
    } catch (error) {
      logger.error(`Failed to get provider stats: ${error}`);
      throw error;
    }
  }
}

export default ProviderManagementService;
