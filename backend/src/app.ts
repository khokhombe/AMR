import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "@/config/index";
import { errorHandler, asyncHandler, AppError } from "@/utils/errors";
import {
  apiLimiter,
  authLimiter,
  paymentLimiter,
  reportLimiter,
} from "@/middleware/rateLimiter";
import { sanitizeInput } from "@/middleware/sanitize";
import { securityHeaders } from "@/middleware/securityHeaders";
import { captureAuditLog } from "@/middleware/auditLog";
import authRoutes from "@/routes/auth-routes";
import webauthnRoutes from "@/routes/webauthn-routes";
import batchRoutes from "@/routes/batch-routes";
import paymentRoutes from "@/routes/payment-routes";
import reconciliationRoutes from "@/routes/reconciliation-routes";
import reportRoutes from "@/routes/report-routes";
import userRoutes from "@/routes/user-routes";
import auditRoutes from "@/routes/audit-routes";
import analyticsRoutes from "@/routes/analytics-routes";
import subscriptionRoutes from "@/routes/subscription-routes";
import twoFactorRoutes from "@/routes/two-factor-routes";
import billingRoutes from "@/routes/billing-routes";
import providerRoutes from "@/routes/provider-routes";
import csvRoutes from "@/routes/csv-routes";
import notificationRoutes from "@/routes/notification-routes";
import webhookRoutes from "@/routes/webhook-routes";
import scheduleRoutes from "@/routes/schedule-routes";
import smsRoutes from "@/routes/sms-routes";
import featureFlagRoutes from "@/routes/feature-flag.routes";
import whiteLabelRoutes from "@/routes/white-label.routes";

export function createApp(): Express {
  const app = express();

  // Security Middleware
  app.use(helmet());
  app.use(securityHeaders);
  app.use(
    cors({
      origin: (origin, callback) => {
        const allowedOrigins = Array.isArray(config.corsOrigin)
          ? config.corsOrigin
          : [config.corsOrigin];

        if (!origin) {
          callback(null, true);
          return;
        }

        if (
          allowedOrigins.some((allowedOrigin) => {
            if (allowedOrigin.startsWith("http")) {
              return allowedOrigin === origin;
            }
            return new RegExp(allowedOrigin).test(origin);
          })
        ) {
          callback(null, true);
          return;
        }

        callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "DELETE", "PUT"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  // Body parsing
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  // Input sanitization
  app.use(sanitizeInput);

  // Rate limiting
  app.use(apiLimiter);

  // Audit logging
  app.use(captureAuditLog);

  // Request logging
  app.use((req: Request, res: Response, next: NextFunction) => {
    console.log(`${req.method} ${req.path}`);
    next();
  });

  // Health check
  app.get("/health", (req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  // API Routes
  app.use("/api/auth", authRoutes);
  app.use("/api/auth/webauthn", webauthnRoutes);
  app.use("/api/auth/2fa", twoFactorRoutes);
  app.use("/api/batches", batchRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/reconciliation", reconciliationRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/subscriptions", subscriptionRoutes);
  app.use("/api/billing", billingRoutes);
  app.use("/api/admin/providers", providerRoutes);
  app.use("/api/csv", csvRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/webhooks", webhookRoutes);
  app.use("/api/sms", smsRoutes);
  app.use("/api/schedules", scheduleRoutes);
  app.use("/api/feature-flags", featureFlagRoutes);
  app.use(whiteLabelRoutes); // Routes include full /api/white-label paths

  // 404 handler
  app.use("*", (req: Request, res: Response) => {
    throw new AppError(404, "Endpoint not found");
  });

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
}
