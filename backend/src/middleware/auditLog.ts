import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "@/middleware/auth";
import { auditService } from "@/services/audit-service";

/**
 * Middleware to automatically capture audit logs for sensitive operations
 */
export const captureAuditLog = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): void => {
  // Capture audit log after response is sent
  const originalSend = _res.send;

  _res.send = function (data: any) {
    // Only log successful operations (2xx status codes)
    if (_res.statusCode >= 200 && _res.statusCode < 300) {
      const sensitiveEndpoints: Record<
        string,
        { action: string; resource: string }
      > = {
        "POST /api/batches": { action: "BATCH_CREATED", resource: "Batch" },
        "DELETE /api/batches": { action: "BATCH_DELETED", resource: "Batch" },
        "POST /api/payments/process-batch": {
          action: "BATCH_PROCESSED",
          resource: "Batch",
        },
        "POST /api/payments/:id/confirm": {
          action: "PAYMENT_CONFIRMED",
          resource: "Payment",
        },
        "POST /api/reconciliation/reconcile-batch": {
          action: "BATCH_RECONCILED",
          resource: "Batch",
        },
        "POST /api/reconciliation/:id/resolve": {
          action: "DISCREPANCY_RESOLVED",
          resource: "Reconciliation",
        },
        "POST /api/users": { action: "USER_CREATED", resource: "User" },
        "DELETE /api/users/:userId": {
          action: "USER_DELETED",
          resource: "User",
        },
        "PATCH /api/users/:userId": {
          action: "USER_UPDATED",
          resource: "User",
        },
        "POST /api/auth/change-password": {
          action: "PASSWORD_CHANGED",
          resource: "User",
        },
      };

      const endpoint = `${req.method} ${req.baseUrl}${req.path}`;
      const match = Object.entries(sensitiveEndpoints).find(([pattern]) => {
        const regex = new RegExp(`^${pattern.replace(/:[^\s/]+/g, "[^/]+")}$`);
        return regex.test(endpoint);
      });

      if (match && req.userId) {
        const [, config] = match;
        const resourceId =
          req.params.id || req.params.userId || req.params.batchId;

        auditService
          .log({
            userId: req.userId,
            action: config.action,
            resource: config.resource,
            resourceId: resourceId || "unknown",
            ipAddress: req.ip,
            userAgent: req.get("user-agent"),
            changes: req.body,
          })
          .catch((err) => {
            console.error("Failed to log audit entry:", err);
          });
      }
    }

    return originalSend.call(this, data);
  };

  next();
};
