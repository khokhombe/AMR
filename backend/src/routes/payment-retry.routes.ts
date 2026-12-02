/**
 * Payment Retry Routes
 * Endpoints for managing payment retries and failure recovery
 */

import { Router, Request, Response, NextFunction } from "express";
import db from "../config/db";
import { authenticate } from "../middleware/auth";
import { PaymentRetryService } from "../services/payment-retry.service";
import { auditLogger } from "../services/audit-logger.service";

const router = Router();
const paymentRetryService = new PaymentRetryService(db);

interface AuthRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    role: string;
  };
}

/**
 * GET /api/payments/:id/retry-history
 * Get retry history for a specific payment
 */
router.get(
  "/payments/:id/retry-history",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      // Verify payment belongs to user's organization
      const payment = await db.payment.findUnique({
        where: { id },
        include: { batch: true },
      });

      if (
        !payment ||
        payment.batch.organizationId !== req.user!.organizationId
      ) {
        return res.status(404).json({ error: "Payment not found" });
      }

      const retryHistory = await paymentRetryService.getRetryHistory(id);

      await auditLogger.log({
        userId,
        action: "payment.view_retry_history",
        resourceType: "Payment",
        resourceId: id,
        organizationId: req.user!.organizationId,
      });

      res.json({
        paymentId: id,
        retryCount: payment.retryCount,
        maxRetries: payment.maxRetries,
        nextRetryAt: payment.nextRetryAt,
        retryHistory,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/payments/:id/retry
 * Manually trigger a retry for a failed payment
 */
router.post(
  "/payments/:id/retry",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { maxRetries = 3, strategy = "exponential" } = req.body;
      const userId = req.user!.id;

      // Verify payment belongs to user's organization
      const payment = await db.payment.findUnique({
        where: { id },
        include: { batch: true },
      });

      if (
        !payment ||
        payment.batch.organizationId !== req.user!.organizationId
      ) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Check authorization - must be admin or finance manager
      if (!["ADMIN", "ORG_ADMIN", "FINANCE_MANAGER"].includes(req.user!.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const result = await paymentRetryService.scheduleRetry(
        id,
        { maxRetries, strategy, initialDelayMs: 1000 },
        "manual",
        `Manual retry triggered by ${userId}`,
      );

      await auditLogger.log({
        userId,
        action: "payment.retry_scheduled",
        resourceType: "Payment",
        resourceId: id,
        organizationId: req.user!.organizationId,
        details: { result },
      });

      if (result.success) {
        res.status(200).json({ success: true, data: result });
      } else {
        res.status(400).json({ success: false, error: result.message });
      }
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/payments/retry/pending
 * Get all payments pending retry (admin only)
 */
router.get(
  "/payments/retry/pending",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // Admin only
      if (req.user!.role !== "SUPER_ADMIN" && req.user!.role !== "ORG_ADMIN") {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const { limit = 50 } = req.query;

      const pendingRetries = await paymentRetryService.getPendingRetries(
        parseInt(limit as string),
      );

      // Filter by organization if not super admin
      const filtered =
        req.user!.role === "SUPER_ADMIN"
          ? pendingRetries
          : await Promise.all(
              pendingRetries.map(async (payment) => {
                const batch = await db.batch.findUnique({
                  where: { id: payment.batchId },
                });
                return batch?.organizationId === req.user!.organizationId
                  ? payment
                  : null;
              }),
            ).then(
              (results) => results.filter(Boolean) as typeof pendingRetries,
            );

      res.json({
        count: filtered.length,
        pendingRetries: filtered,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/payments/retry/dead-letter
 * Get dead-lettered payments requiring manual intervention
 */
router.get(
  "/payments/retry/dead-letter",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      // Admin only
      if (!["ADMIN", "ORG_ADMIN", "SUPER_ADMIN"].includes(req.user!.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const organizationId =
        req.user!.role === "SUPER_ADMIN" ? undefined : req.user!.organizationId;

      const deadLettered =
        await paymentRetryService.getDeadLetteredPayments(organizationId);

      res.json({
        count: deadLettered.length,
        deadLetteredPayments: deadLettered,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/payments/:id/dead-letter/recover
 * Recover a dead-lettered payment after root cause is fixed
 */
router.post(
  "/payments/:id/dead-letter/recover",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const userId = req.user!.id;

      if (!reason) {
        return res.status(400).json({ error: "reason is required" });
      }

      // Verify payment belongs to user's organization
      const payment = await db.payment.findUnique({
        where: { id },
        include: { batch: true },
      });

      if (
        !payment ||
        payment.batch.organizationId !== req.user!.organizationId
      ) {
        return res.status(404).json({ error: "Payment not found" });
      }

      if (!payment.isDeadLettered) {
        return res.status(400).json({ error: "Payment is not dead-lettered" });
      }

      // Check authorization
      if (!["ADMIN", "ORG_ADMIN"].includes(req.user!.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const result = await paymentRetryService.retryDeadLetteredPayment(
        id,
        reason,
      );

      await auditLogger.log({
        userId,
        action: "payment.dead_letter_recovered",
        resourceType: "Payment",
        resourceId: id,
        organizationId: req.user!.organizationId,
        details: { reason, result },
      });

      res.json({ success: result.success, data: result });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/payments/:id/fallback-recovery
 * Try recovery with fallback provider
 */
router.post(
  "/payments/:id/fallback-recovery",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { fallbackProviderId } = req.body;
      const userId = req.user!.id;

      if (!fallbackProviderId) {
        return res
          .status(400)
          .json({ error: "fallbackProviderId is required" });
      }

      // Verify payment belongs to user's organization
      const payment = await db.payment.findUnique({
        where: { id },
        include: { batch: true },
      });

      if (
        !payment ||
        payment.batch.organizationId !== req.user!.organizationId
      ) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Check authorization
      if (!["ADMIN", "ORG_ADMIN", "FINANCE_MANAGER"].includes(req.user!.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const result = await paymentRetryService.attemptRecoveryWithFallback(
        id,
        fallbackProviderId,
      );

      await auditLogger.log({
        userId,
        action: "payment.fallback_recovery_attempted",
        resourceType: "Payment",
        resourceId: id,
        organizationId: req.user!.organizationId,
        details: { fallbackProviderId, result },
      });

      res.json({ success: result.success, data: result });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/retry-stats
 * Get retry statistics and success rates
 */
router.get(
  "/retry-stats",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const organizationId =
        req.user!.role === "SUPER_ADMIN" ? undefined : req.user!.organizationId;

      const stats = await paymentRetryService.getRetryStats(organizationId);

      res.json({ stats });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
