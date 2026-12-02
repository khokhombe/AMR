/**
 * SMS Controller
 * Handles SMS-related API endpoints
 *
 * SECURITY: /incoming is an external webhook (Africa's Talking) - verified via HMAC
 * All other endpoints require authentication
 */

import { Router, Request, Response, NextFunction } from "express";
import { logger } from "@/utils/logger";
import { smsGatewayService } from "@/services/sms/sms-gateway.service";
import { smsParserService } from "@/services/sms/sms-parser.service";
import { AppError } from "@/utils/errors";
import { authenticate, authorize, AuthRequest } from "@/middleware/auth";
import prisma from "@/config/db";
import crypto from "crypto";
import { config } from "@/config";

export const smsRouter = Router();

/**
 * POST /api/sms/incoming
 * Webhook endpoint for Africa's Talking incoming SMS
 *
 * SECURITY: Verified via HMAC signature from Africa's Talking
 */
smsRouter.post(
  "/incoming",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // SECURITY: Verify HMAC signature from Africa's Talking
      const signature = req.headers["x-at-signature"] as string;
      if (config.africasTalking?.webhookSecret && signature) {
        const rawBody = JSON.stringify(req.body);
        const expectedSignature = crypto
          .createHmac("sha256", config.africasTalking.webhookSecret)
          .update(rawBody)
          .digest("hex");

        if (signature !== expectedSignature) {
          logger.warn("SMS webhook HMAC verification failed");
          return res.status(401).json({
            success: false,
            error: "Invalid signature",
          });
        }
      }

      const { from, to, text, date, id, linkId } = req.body;

      // Validate required fields
      if (!from || !text) {
        logger.warn("Invalid SMS webhook payload", {
          from,
          text: text?.substring(0, 50),
        });
        return res.status(400).json({
          success: false,
          error: "Missing required fields: from, text",
        });
      }

      logger.info("SMS webhook received", {
        from,
        messageLength: text.length,
        date,
      });

      // Handle the incoming SMS
      await smsGatewayService.handleIncomingSMS({
        from,
        to,
        text,
        date,
        id,
        linkId,
      });

      // Always return 200 to acknowledge receipt
      res.status(200).json({
        success: true,
        message: "SMS received and processed",
      });
    } catch (error) {
      logger.error("Error in SMS webhook handler:", error);
      // Still return 200 to acknowledge (don't let webhook retry)
      res.status(200).json({
        success: false,
        error: "Internal error processing SMS",
      });
    }
  },
);

// ============================================================================
// All endpoints below require authentication
// ============================================================================

/**
 * POST /api/sms/send
 * Send SMS to recipient
 * RBAC: ADMIN and FINANCE can send SMS
 */
smsRouter.post(
  "/send",
  authenticate,
  authorize(["ADMIN", "FINANCE"]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { toNumber, message, paymentId } = req.body;

      // Validate
      if (!toNumber || !message) {
        throw new AppError(400, "Missing required fields: toNumber, message");
      }

      if (message.length > 160) {
        logger.warn("SMS message exceeds 160 characters", {
          length: message.length,
        });
      }

      logger.info("Sending SMS", {
        toNumber: toNumber.substring(0, 6) + "****",
      });

      // Send SMS
      const result = await smsGatewayService.sendSMS({
        toNumber,
        message,
        metadata: { paymentId },
      });

      if (!result.success) {
        throw new AppError(500, "Failed to send SMS: " + result.errorMessage);
      }

      return res.status(200).json({
        success: true,
        messageId: result.messageId,
        status: result.status,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/sms/logs
 * Get SMS logs (paginated)
 * RBAC: ADMIN can view all logs
 */
smsRouter.get(
  "/logs",
  authenticate,
  authorize(["ADMIN"]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const direction = req.query.direction as string | undefined;
      const status = req.query.status as string | undefined;
      const paymentId = req.query.paymentId as string | undefined;

      const skip = (page - 1) * limit;

      // Build filter
      const where: any = {};
      if (direction) where.direction = direction;
      if (status) where.status = status;
      if (paymentId) where.paymentId = paymentId;

      // Get logs
      const logs = await prisma.sMSLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          direction: true,
          provider: true,
          fromNumber: true,
          toNumber: true,
          message: true,
          messageId: true,
          status: true,
          parsed: true,
          createdAt: true,
          paymentId: true,
        },
      });

      // Get total count
      const total = await prisma.sMSLog.count({ where });

      return res.status(200).json({
        success: true,
        data: logs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/sms/logs/:smsLogId
 * Get single SMS log details
 * RBAC: ADMIN can view SMS log details
 */
smsRouter.get(
  "/logs/:smsLogId",
  authenticate,
  authorize(["ADMIN"]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { smsLogId } = req.params;

      const log = await prisma.sMSLog.findUnique({
        where: { id: smsLogId },
        include: {
          payment: {
            select: {
              id: true,
              phoneNumber: true,
              amount: true,
              status: true,
              batch: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      if (!log) {
        throw new AppError(404, "SMS log not found");
      }

      return res.status(200).json({
        success: true,
        data: log,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/sms/parse
 * Test SMS parsing (admin endpoint)
 * RBAC: ADMIN only
 */
smsRouter.post(
  "/parse",
  authenticate,
  authorize(["ADMIN"]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { message } = req.body;

      if (!message) {
        throw new AppError(400, "Missing required field: message");
      }

      logger.info("Testing SMS parsing", { messageLength: message.length });

      // Parse the SMS
      const parsed = await smsParserService.parse(message);

      if (!parsed) {
        return res.status(200).json({
          success: false,
          message: "Could not parse SMS message",
          parsed: null,
        });
      }

      return res.status(200).json({
        success: true,
        message: "SMS parsed successfully",
        parsed,
        isPaymentSMS: smsParserService.isLikelyPaymentSMS(message),
        reference: smsParserService.extractReference(message),
        amount: smsParserService.extractAmount(message),
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/sms/health
 * Check SMS gateway health
 * RBAC: ADMIN only
 */
smsRouter.post(
  "/health",
  authenticate,
  authorize(["ADMIN"]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const isHealthy = await smsGatewayService.healthCheck();

      return res.status(isHealthy ? 200 : 503).json({
        success: isHealthy,
        status: isHealthy ? "healthy" : "unhealthy",
        service: "SMS Gateway (Africa's Talking)",
      });
    } catch (error) {
      next(error);
    }
  },
);

export default smsRouter;
