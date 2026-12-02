import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics-service";
import { logger } from "@/utils/logger";

const router = Router();

/**
 * Analytics Routes
 * Base path: /api/analytics
 */

/**
 * GET /api/analytics/metrics
 * Get dashboard metrics for the current user
 */
router.get(
  "/metrics",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const days = parseInt(req.query.days as string) || 30;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const metrics = await analyticsService.getDashboardMetrics(userId, days);

      res.json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      logger.error("Error fetching metrics", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/analytics/data
 * Get analytics data for a time period
 */
router.get(
  "/data",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const startDate = new Date(req.query.startDate as string);
      const endDate = new Date(req.query.endDate as string);
      const groupBy = (req.query.groupBy as "day" | "week" | "month") || "day";

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return res.status(400).json({
          error: "Invalid date format. Use ISO 8601 format.",
        });
      }

      const analytics = await analyticsService.getAnalytics(
        userId,
        startDate,
        endDate,
        groupBy,
      );

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error: any) {
      logger.error("Error fetching analytics", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/analytics/audit-logs
 * Get audit logs
 */
router.get(
  "/audit-logs",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const entityType = req.query.entityType as string;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const logs = await analyticsService.getAuditLogs(
        userId,
        limit,
        offset,
        entityType,
      );

      res.json({
        success: true,
        data: logs,
      });
    } catch (error: any) {
      logger.error("Error fetching audit logs", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/analytics/success-rate-trend
 * Get success rate trend over time
 */
router.get(
  "/success-rate-trend",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const days = parseInt(req.query.days as string) || 30;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const trend = await analyticsService.getSuccessRateTrend(userId, days);

      res.json({
        success: true,
        data: trend,
      });
    } catch (error: any) {
      logger.error("Error fetching success rate trend", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/analytics/audit-log
 * Create audit log entry (internal use)
 */
router.post(
  "/audit-log",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { action, entityType, entityId, changes } = req.body;
      const userId = req.user?.id || "SYSTEM";
      const userAgent = req.get("user-agent") || "UNKNOWN";
      const ipAddress = req.ip || "0.0.0.0";

      if (!action || !entityType || !entityId) {
        return res.status(400).json({
          error: "Missing required fields: action, entityType, entityId",
        });
      }

      await analyticsService.createAuditLog({
        action,
        entityType,
        entityId,
        changes: changes || {},
        userId,
        userAgent,
        ipAddress,
      });

      res.json({
        success: true,
        message: "Audit log created",
      });
    } catch (error: any) {
      logger.error("Error creating audit log", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
