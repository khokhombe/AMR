import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import { webhookService } from "@/services/webhook-service";
import { airtelMoneyClient } from "@/services/airtel-money-client";
import { logger } from "@/utils/logger";

const router = Router();

/**
 * Reconciliation Routes
 * Base path: /api/reconciliation
 */

/**
 * POST /api/reconciliation/batch/:batchId
 * Reconcile payments for a specific batch with Airtel
 */
router.post(
  "/batch/:batchId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { batchId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify batch belongs to user
      const batch = await prisma.batch.findFirst({
        where: {
          id: batchId,
          createdBy: userId,
        },
      });

      if (!batch) {
        return res.status(404).json({ error: "Batch not found" });
      }

      // Reconcile payments
      const result = await webhookService.reconcilePayments(batchId);

      logger.info("Batch reconciliation completed", {
        batchId,
        synced: result.synced,
        failed: result.failed,
      });

      res.json({
        success: true,
        message: `Reconciled ${result.synced} payments`,
        data: result,
      });
    } catch (error: any) {
      logger.error("Reconciliation error", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/reconciliation/payment/:paymentId/retry
 * Retry a failed payment
 */
router.post(
  "/payment/:paymentId/retry",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { paymentId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const result = await webhookService.retryPayment(paymentId);

      if (!result.success) {
        return res.status(400).json({
          error: result.message,
        });
      }

      logger.info("Payment retry successful", { paymentId });

      res.json({
        success: true,
        message: result.message,
        data: { transactionId: result.transactionId },
      });
    } catch (error: any) {
      logger.error("Payment retry error", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/reconciliation/status/:transactionId
 * Get transaction status from Airtel
 */
router.get(
  "/status/:transactionId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { transactionId } = req.params;

      const status =
        await airtelMoneyClient.getTransactionStatus(transactionId);

      res.json({
        success: true,
        data: status,
      });
    } catch (error: any) {
      logger.error("Status check error", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/reconciliation/balance
 * Get Airtel account balance
 */
router.get(
  "/balance",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const balance = await airtelMoneyClient.getAccountBalance();

      res.json({
        success: true,
        data: balance,
      });
    } catch (error: any) {
      logger.error("Balance check error", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
