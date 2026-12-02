import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import WebhookService from "@/services/webhook.service";
import { verifyHmac, decrypt } from "@/utils/encryption";
import { reconciliationService } from "@/services/reconciliation-enhanced.service";
import { auditLogger } from "@/services/audit-logger.service";
import { logger } from "@/utils/logger";
import prisma from "@/config/db";

const router = Router();

/**
 * Webhook Management Routes
 * Base path: /api/webhooks
 */

/**
 * POST /api/webhooks/provider/:providerId/payment-status
 * Provider payment status webhook (unauthenticated, HMAC verified)
 * Expects: { transactionId, status, amount, reference, timestamp, signature }
 */
router.post(
  "/provider/:providerId/payment-status",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { providerId } = req.params;
      const { signature, ...payload } = req.body;

      // Get provider and verify signature
      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      if (!provider) {
        return res.status(404).json({
          success: false,
          error: "Provider not found",
        });
      }

      // Verify HMAC signature
      let webhookSecret: string;
      try {
        const decryptedSecret = decrypt(
          provider.webhookSecret as unknown as any,
        );
        webhookSecret = decryptedSecret;
      } catch (error) {
        logger.error(
          `Failed to decrypt webhook secret for provider ${providerId}`,
        );
        return res.status(500).json({
          success: false,
          error: "Webhook configuration error",
        });
      }

      const payloadString = JSON.stringify(payload);
      const isValid = verifyHmac(payloadString, signature, webhookSecret);

      if (!isValid) {
        logger.warn(`Invalid webhook signature from provider ${providerId}`);
        await auditLogger.log({
          action: "WEBHOOK_FAILED",
          userId: "system",
          resource: "Webhook",
          resourceId: providerId,
          changes: { reason: "Invalid signature", providerId },
        });
        return res.status(401).json({
          success: false,
          error: "Invalid signature",
        });
      }

      // Process webhook based on status
      const { transactionId, status, reference } = payload;

      if (status === "SUCCESS") {
        // Find corresponding batch item and mark as confirmed
        const batchItem = await prisma.batchItem.findFirst({
          where: { providerReference: reference },
        });

        if (batchItem) {
          await prisma.batchItem.update({
            where: { id: batchItem.id },
            data: {
              status: "CONFIRMED",
              providerReference: transactionId,
            },
          });

          // Queue for reconciliation
          await reconciliationService.reconcilePayment(batchItem.id);

          await auditLogger.log({
            action: "PAYMENT_CONFIRMED",
            userId: "system",
            resource: "Payment",
            resourceId: batchItem.id,
            changes: { providerId, transactionId, reference },
          });
        }
      } else if (status === "FAILED") {
        // Mark payment as failed
        const batchItem = await prisma.batchItem.findFirst({
          where: { providerReference: reference },
        });

        if (batchItem) {
          await prisma.batchItem.update({
            where: { id: batchItem.id },
            data: {
              status: "FAILED",
              errorMessage: `Provider error: ${payload.errorMessage || "Unknown"}`,
            },
          });

          await auditLogger.log({
            action: "PAYMENT_FAILED",
            userId: "system",
            resource: "Payment",
            resourceId: batchItem.id,
            changes: { providerId, transactionId, reference },
          });
        }
      }

      // Log webhook delivery
      await auditLogger.log({
        action: "WEBHOOK_DELIVERED",
        userId: "system",
        resource: "Webhook",
        resourceId: providerId,
        changes: { transactionId, status, reference },
      });

      res.json({
        success: true,
        message: "Webhook processed",
      });
    } catch (error) {
      logger.error(`Webhook processing failed: ${error}`);
      res.status(500).json({
        success: false,
        error: "Webhook processing failed",
      });
    }
  },
);

/**
 * GET /api/webhooks
 * Get user's registered webhooks
 */
router.get(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: "Unauthorized",
        });
      }

      let webhooks = [];
      try {
        webhooks = await WebhookService.getUserWebhooks(userId);
      } catch (serviceError) {
        logger.warn(
          `Webhook service error: ${serviceError}, returning empty list`,
        );
      }

      res.json({
        success: true,
        webhooks,
        data: webhooks,
        count: webhooks.length,
      });
    } catch (error) {
      logger.error(`Failed to get webhooks: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get webhooks",
      });
    }
  },
);

/**
 * POST /api/webhooks
 * Register a new webhook
 */
router.post(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { url, events, secret } = req.body;

      if (!url || !events || !Array.isArray(events)) {
        return res.status(400).json({
          success: false,
          error: "Missing required fields: url, events (array)",
        });
      }

      const userId = (req as any).userId;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: "Unauthorized",
        });
      }

      const webhook = await WebhookService.registerWebhook(
        userId,
        url,
        events,
        secret,
      );

      res.status(201).json({
        success: true,
        data: webhook,
        message: "Webhook registered successfully",
      });
    } catch (error) {
      logger.error(`Failed to register webhook: ${error}`);
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  },
);

/**
 * PUT /api/webhooks/:id
 * Update webhook configuration
 */
router.put(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const webhook = await WebhookService.updateWebhook(
        req.params.id,
        req.body,
      );

      res.json({
        success: true,
        data: webhook,
        message: "Webhook updated successfully",
      });
    } catch (error) {
      logger.error(`Failed to update webhook: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to update webhook",
      });
    }
  },
);

/**
 * DELETE /api/webhooks/:id
 * Delete webhook
 */
router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await WebhookService.deleteWebhook(req.params.id);

      res.json({
        success: true,
        message: "Webhook deleted successfully",
      });
    } catch (error) {
      logger.error(`Failed to delete webhook: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to delete webhook",
      });
    }
  },
);

/**
 * POST /api/webhooks/:id/test
 * Test webhook delivery
 */
router.post(
  "/:id/test",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await WebhookService.testWebhook(req.params.id);

      const statusCode = result.success ? 200 : 503;
      res.status(statusCode).json({
        success: result.success,
        data: result,
      });
    } catch (error) {
      logger.error(`Failed to test webhook: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to test webhook",
      });
    }
  },
);

/**
 * GET /api/webhooks/:id/history
 * Get webhook delivery history
 */
router.get(
  "/:id/history",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const history = await WebhookService.getWebhookHistory(
        req.params.id,
        parseInt((req.query.limit as string) || "50"),
      );

      res.json({
        success: true,
        data: history,
      });
    } catch (error) {
      logger.error(`Failed to get webhook history: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get webhook history",
      });
    }
  },
);

/**
 * GET /api/webhooks/:id/deliveries
 * Alias for /api/webhooks/:id/history - Get webhook delivery history
 */
router.get(
  "/:id/deliveries",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const history = await WebhookService.getWebhookHistory(
        req.params.id,
        parseInt((req.query.limit as string) || "50"),
      );

      res.json({
        success: true,
        deliveries: history,
        data: history,
      });
    } catch (error) {
      logger.error(`Failed to get webhook deliveries: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get webhook deliveries",
      });
    }
  },
);

export default router;
