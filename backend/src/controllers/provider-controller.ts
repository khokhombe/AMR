/**
 * Provider Controller
 * Handles HTTP requests for provider management
 * Thin controller delegating to services
 */

import { Request, Response, NextFunction } from "express";
import { AppError, asyncHandler } from "@/utils/errors";
import { providerInitializationService } from "@/services/provider-initialization.service";
import { providerRegistry } from "@/services/provider-registry.service";
import { circuitBreakerManager } from "@/services/circuit-breaker.service";
import { fraudDetectionService } from "@/services/fraud-detection.service";
import { reconciliationService } from "@/services/reconciliation-enhanced.service";
import { Errors } from "@/utils/error-handler";
import { logger } from "@/utils/logger";
import prisma from "@/config/db";

class ProviderController {
  /**
   * List all providers
   * GET /api/admin/providers
   */
  async listProviders(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const providers = await prisma.provider.findMany({
        select: {
          id: true,
          type: true,
          name: true,
          enabled: true,
          isDefault: true,
          apiUrl: true,
          logoUrl: true,
          description: true,
          supportedCountries: true,
          healthStatus: true,
          lastHealthCheck: true,
          createdAt: true,
          updatedAt: true,
          // Don't select credentials
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({
        status: "success",
        data: providers,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get provider by ID
   * GET /api/admin/providers/:providerId
   */
  async getProvider(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { providerId } = req.params;

      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
        select: {
          id: true,
          type: true,
          name: true,
          enabled: true,
          isDefault: true,
          apiUrl: true,
          webhookUrl: true,
          webhookSecret: true,
          logoUrl: true,
          description: true,
          supportedCountries: true,
          rateLimit: true,
          metadata: true,
          healthStatus: true,
          lastHealthCheck: true,
          createdAt: true,
          updatedAt: true,
          // Don't select credentials
        },
      });

      if (!provider) {
        throw new AppError(404, "Provider not found");
      }

      res.json({
        status: "success",
        data: provider,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create new provider
   * POST /api/admin/providers
   */
  async createProvider(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        type,
        name,
        apiUrl,
        credentials,
        webhookUrl,
        webhookSecret,
        logoUrl,
        description,
        supportedCountries,
        metadata,
      } = req.body;

      // Validation
      if (!type || !name || !apiUrl) {
        throw new AppError(400, "Missing required fields: type, name, apiUrl");
      }

      // Check if provider with same type and name already exists
      const existing = await prisma.provider.findUnique({
        where: { type_name: { type, name } },
      });

      if (existing) {
        throw new AppError(
          409,
          `Provider of type ${type} named ${name} already exists`,
        );
      }

      // Create in database
      const provider = await prisma.provider.create({
        data: {
          type,
          name,
          enabled: true,
          isDefault: false,
          apiUrl,
          credentials: (credentials as any) || {},
          webhookUrl,
          webhookSecret,
          logoUrl,
          description,
          supportedCountries: supportedCountries || [],
          metadata: (metadata as any) || undefined,
        },
        select: {
          id: true,
          type: true,
          name: true,
          enabled: true,
          isDefault: true,
          apiUrl: true,
          logoUrl: true,
          description: true,
          supportedCountries: true,
          healthStatus: true,
          createdAt: true,
        },
      });

      logger.info(`Provider created: ${type} - ${name}`, {
        providerId: provider.id,
      });

      res.status(201).json({
        status: "success",
        data: provider,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update provider
   * PATCH /api/admin/providers/:providerId
   */
  async updateProvider(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { providerId } = req.params;
      const {
        enabled,
        isDefault,
        name,
        apiUrl,
        webhookUrl,
        webhookSecret,
        metadata,
      } = req.body;

      // Check provider exists
      const existing = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      if (!existing) {
        throw new AppError(404, "Provider not found");
      }

      // If setting as default, unset others
      const updateData: any = {
        ...(enabled !== undefined && { enabled }),
        ...(isDefault && { isDefault: true }),
        ...(name && { name }),
        ...(apiUrl && { apiUrl }),
        ...(webhookUrl && { webhookUrl }),
        ...(webhookSecret && { webhookSecret }),
        ...(metadata && { metadata: metadata as any }),
      };

      if (isDefault) {
        // Unset default on all other providers
        await prisma.provider.updateMany({
          where: { id: { not: providerId } },
          data: { isDefault: false },
        });
      }

      const updated = await prisma.provider.update({
        where: { id: providerId },
        data: updateData,
        select: {
          id: true,
          type: true,
          name: true,
          enabled: true,
          isDefault: true,
          apiUrl: true,
          logoUrl: true,
          description: true,
          supportedCountries: true,
          healthStatus: true,
          lastHealthCheck: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      // Update in registry if it's loaded
      try {
        providerRegistry.updateConfig(providerId, updateData);
      } catch (regError) {
        // Provider might not be initialized yet, that's OK
        logger.warn(`Could not update registry for ${providerId}:`, regError);
      }

      logger.info(`Provider updated: ${providerId}`, updateData);

      res.json({
        status: "success",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete provider
   * DELETE /api/admin/providers/:providerId
   */
  async deleteProvider(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { providerId } = req.params;

      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      if (!provider) {
        throw new AppError(404, "Provider not found");
      }

      // Check if it's the default provider
      if (provider.isDefault) {
        throw new AppError(
          400,
          "Cannot delete default provider. Set another as default first.",
        );
      }

      // Check if provider has active batches
      const activeBatches = await prisma.batch.count({
        where: {
          providerId,
          status: { in: ["UPLOADED", "PROCESSING"] },
        },
      });

      if (activeBatches > 0) {
        throw new AppError(
          400,
          `Cannot delete provider with ${activeBatches} active batches`,
        );
      }

      await prisma.provider.delete({
        where: { id: providerId },
      });

      logger.info(`Provider deleted: ${providerId}`);

      res.json({
        status: "success",
        message: "Provider deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Test provider credentials
   * POST /api/admin/providers/:providerId/test
   */
  async testProvider(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { providerId } = req.params;

      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      if (!provider) {
        throw new AppError(404, "Provider not found");
      }

      // Get provider instance from registry, or initialize on-demand
      let providerInstance;
      try {
        providerInstance = providerRegistry.getProvider(providerId);
      } catch (error) {
        // Try to initialize the provider on-demand
        try {
          await providerInitializationService.loadProvider(provider);
          providerInstance = providerRegistry.getProvider(providerId);
        } catch (initError) {
          throw new AppError(
            503,
            `Provider initialization failed: ${initError instanceof Error ? initError.message : "Unknown error"}`,
          );
        }
      }

      // Get provider config
      const config = providerRegistry.getConfig(providerId);

      // Test credentials
      let valid = false;
      let errorMessage = "";

      try {
        valid = await providerInstance.validateCredentials(config);
      } catch (testError) {
        valid = false;
        errorMessage =
          testError instanceof Error ? testError.message : "Validation failed";
      }

      logger.info(`Provider credentials test: ${providerId}`, { valid });

      // Update last health check
      await prisma.provider.update({
        where: { id: providerId },
        data: {
          lastHealthCheck: new Date(),
          healthStatus: valid ? "HEALTHY" : "OFFLINE",
        },
      });

      res.json({
        status: "success",
        data: {
          valid,
          providerId,
          timestamp: new Date(),
          error: errorMessage || null,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get health statuses of all enabled providers
   * GET /api/admin/providers/health
   */
  async getHealthStatuses(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const statuses = await providerRegistry.getHealthStatuses();

      res.json({
        status: "success",
        data: statuses,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get circuit breaker status for a provider
   * GET /api/admin/providers/:providerId/circuit-breaker
   */
  getCircuitBreakerStatus = asyncHandler(
    async (req: Request, res: Response) => {
      const { providerId } = req.params;

      const allMetrics = (circuitBreakerManager as any).getAllMetrics();
      const metrics = allMetrics[providerId];
      if (!metrics) {
        throw Errors.providerNotFound(providerId);
      }

      res.json({
        status: "success",
        data: {
          providerId,
          ...metrics,
        },
      });
    },
  );

  /**
   * Reset circuit breaker for a provider
   * POST /api/admin/providers/:providerId/circuit-breaker/reset
   */
  resetCircuitBreaker = asyncHandler(async (req: Request, res: Response) => {
    const { providerId } = req.params;
    const userId = (req as any).userId;

    // Verify provider exists
    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
    });

    if (!provider) {
      throw Errors.providerNotFound(providerId);
    }

    // Reset circuit breaker
    (circuitBreakerManager as any).resetBreaker(providerId);

    res.json({
      status: "success",
      data: {
        providerId,
        message: "Circuit breaker reset",
      },
    });
  });

  /**
   * Get fraud detection status and statistics
   * GET /api/admin/fraud/status
   */
  getFraudStatus = asyncHandler(async (req: Request, res: Response) => {
    // Get recent fraud detections
    const fraudLogs = await prisma.auditLog.findMany({
      where: { action: "FRAUD_DETECTION_TRIGGERED" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        resourceId: true,
        changes: true,
        createdAt: true,
      },
    });

    // Get count by fraud risk in last 24 hours
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentFraudCount = await prisma.auditLog.count({
      where: {
        action: "FRAUD_DETECTION_TRIGGERED",
        createdAt: { gte: last24h },
      },
    });

    res.json({
      status: "success",
      data: {
        recentCount24h: recentFraudCount,
        recentDetections: fraudLogs,
        summary: {
          total: fraudLogs.length,
          lastDetection: fraudLogs[0]?.createdAt || null,
        },
      },
    });
  });

  /**
   * Get pending reconciliation items
   * GET /api/admin/reconciliation/pending
   */
  getPendingReconciliations = asyncHandler(
    async (req: Request, res: Response) => {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 500);

      const pending =
        await reconciliationService.getPendingReconciliations(limit);

      res.json({
        status: "success",
        data: {
          count: pending.length,
          items: pending,
        },
      });
    },
  );

  /**
   * Manually resolve a reconciliation item
   * POST /api/admin/reconciliation/:reconciliationId/resolve
   */
  resolveReconciliation = asyncHandler(async (req: Request, res: Response) => {
    const { reconciliationId } = req.params;
    const { resolution, notes } = req.body;
    const userId = (req as any).userId;

    if (
      !resolution ||
      !["MATCHED", "UNMATCHED", "MANUAL_APPROVAL"].includes(resolution)
    ) {
      throw Errors.validationFailed(
        "Invalid resolution. Must be MATCHED, UNMATCHED, or MANUAL_APPROVAL",
      );
    }

    const result = await (reconciliationService as any).resolveReconciliation(
      reconciliationId,
      resolution,
      notes || "Manually resolved by admin",
    );

    res.json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get provider statistics and performance metrics
   * GET /api/admin/providers/:providerId/stats
   */
  getProviderStats = asyncHandler(async (req: Request, res: Response) => {
    const { providerId } = req.params;
    // Verify provider exists
    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
    });

    if (!provider) {
      throw Errors.providerNotFound(providerId);
    }

    // Get payment statistics for this provider
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const last30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Get transaction counts by status in last 24 hours
    const payments24h = await prisma.payment.findMany({
      where: {
        providerId,
        createdAt: { gte: last24h },
      },
      select: {
        id: true,
        status: true,
        amount: true,
      },
    });

    // Get transaction counts for longer periods
    const payments7d = await prisma.payment.count({
      where: {
        providerId,
        createdAt: { gte: last7d },
      },
    });

    const payments30d = await prisma.payment.count({
      where: {
        providerId,
        createdAt: { gte: last30d },
      },
    });

    const totalPayments = await prisma.payment.count({
      where: { providerId },
    });

    // Calculate statistics using correct status values
    const successful24h = payments24h.filter(
      (p) => p.status === "CONFIRMED" || p.status === "RECONCILED",
    ).length;
    const failed24h = payments24h.filter((p) => p.status === "FAILED").length;
    const pending24h = payments24h.filter(
      (p) => p.status === "PENDING" || p.status === "SENT",
    ).length;
    const total24h = payments24h.length;
    const amount24h = payments24h
      .filter((p) => p.status === "CONFIRMED" || p.status === "RECONCILED")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    // Get reconciliation data through payment relationships
    const reconData = await prisma.reconciliation.groupBy({
      by: ["status"],
      where: {
        payment: {
          providerId,
        },
      },
      _count: true,
    });

    const reconStats = {
      pending: reconData.find((r) => r.status === "PENDING")?._count || 0,
      matched: reconData.find((r) => r.status === "MATCHED")?._count || 0,
      unmatched: reconData.find((r) => r.status === "UNMATCHED")?._count || 0,
    };

    res.json({
      status: "success",
      data: {
        providerId,
        providerName: provider.name,
        stats: {
          last24Hours: {
            total: total24h,
            successful: successful24h,
            failed: failed24h,
            pending: pending24h,
            successRate: total24h > 0 ? (successful24h / total24h) * 100 : 0,
            totalAmount: amount24h,
          },
          last7Days: {
            total: payments7d,
          },
          last30Days: {
            total: payments30d,
          },
          allTime: {
            total: totalPayments,
          },
          reconciliation: reconStats,
        },
        health: {
          status: provider.healthStatus || "UNKNOWN",
          lastChecked: provider.lastHealthCheck,
        },
      },
    });
  });
}

export const providerController = new ProviderController();
