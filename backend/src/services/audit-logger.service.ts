/**
 * Comprehensive audit logging service
 * Tracks all sensitive operations for compliance and security
 */

import db from "@/config/db";

export type AuditAction =
  | "BATCH_CREATED"
  | "BATCH_DELETED"
  | "BATCH_PROCESSING_STARTED"
  | "BATCH_PROCESSING_COMPLETED"
  | "BATCH_PROCESSING_FAILED"
  | "PAYMENT_SENT"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_FAILED"
  | "PAYMENT_RECONCILED"
  | "PROVIDER_CREDENTIAL_ACCESSED"
  | "PROVIDER_CREDENTIAL_UPDATED"
  | "WEBHOOK_DELIVERED"
  | "WEBHOOK_FAILED"
  | "RECONCILIATION_COMPLETED"
  | "EXPORT_REPORT"
  | "USER_LOGIN"
  | "USER_LOGOUT"
  | "USER_PERMISSION_CHANGED"
  | "FRAUD_DETECTION_TRIGGERED"
  | "MANUAL_APPROVAL_GRANTED"
  | "MANUAL_APPROVAL_DENIED";

export interface AuditLogEntry {
  userId?: string;
  action: AuditAction;
  resource: string;
  resourceId: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  severity?: "info" | "warning" | "critical";
  metadata?: Record<string, any>;
}

export interface AuditQueryOptions {
  action?: AuditAction;
  userId?: string;
  resourceId?: string;
  resource?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

class AuditLogger {
  /**
   * Log an action
   */
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId,
          changes: entry.changes ? JSON.stringify(entry.changes) : null,
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent,
        },
      });

      // Log to console for immediate visibility
      console.log(
        `[AUDIT] ${entry.action} | Resource: ${entry.resource}:${entry.resourceId} | User: ${entry.userId || "SYSTEM"} | Severity: ${entry.severity || "info"}`,
      );

      // For critical actions, log additional context
      if (entry.severity === "critical") {
        console.error(`[CRITICAL AUDIT] ${entry.action}`, {
          resource: entry.resource,
          resourceId: entry.resourceId,
          userId: entry.userId,
          metadata: entry.metadata,
        });
      }
    } catch (error) {
      console.error("Failed to log audit entry:", error);
    }
  }

  /**
   * Log batch creation
   */
  async logBatchCreated(
    batchId: string,
    userId: string,
    fileName?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    await this.log({
      userId,
      action: "BATCH_CREATED",
      resource: "Batch",
      resourceId: batchId,
      metadata: { fileName, ...metadata },
    });
  }

  /**
   * Log batch processing started
   */
  async logBatchProcessingStarted(
    batchId: string,
    providerId?: string,
  ): Promise<void> {
    await this.log({
      action: "BATCH_PROCESSING_STARTED",
      resource: "Batch",
      resourceId: batchId,
      metadata: { providerId },
    });
  }

  /**
   * Log batch processing completed
   */
  async logBatchProcessingCompleted(
    batchId: string,
    successCount: number,
    failureCount: number,
    processingTimeMs: number,
  ): Promise<void> {
    await this.log({
      action: "BATCH_PROCESSING_COMPLETED",
      resource: "Batch",
      resourceId: batchId,
      metadata: { successCount, failureCount, processingTimeMs },
    });
  }

  /**
   * Log payment sent
   */
  async logPaymentSent(
    paymentId: string,
    batchId: string,
    phoneNumber: string,
    amount: number,
    transactionId?: string,
  ): Promise<void> {
    await this.log({
      action: "PAYMENT_SENT",
      resource: "Payment",
      resourceId: paymentId,
      metadata: {
        batchId,
        phoneNumber: this.maskPhoneNumber(phoneNumber),
        amount,
        transactionId,
      },
    });
  }

  /**
   * Log payment confirmed
   */
  async logPaymentConfirmed(
    paymentId: string,
    transactionId: string,
  ): Promise<void> {
    await this.log({
      action: "PAYMENT_CONFIRMED",
      resource: "Payment",
      resourceId: paymentId,
      metadata: { transactionId },
    });
  }

  /**
   * Log payment failed
   */
  async logPaymentFailed(
    paymentId: string,
    errorCode: string,
    errorMessage: string,
  ): Promise<void> {
    await this.log({
      action: "PAYMENT_FAILED",
      resource: "Payment",
      resourceId: paymentId,
      severity: "warning",
      metadata: { errorCode, errorMessage },
    });
  }

  /**
   * Log provider credential access
   */
  async logProviderCredentialAccessed(
    providerId: string,
    userId: string,
    action: "READ" | "UPDATE" | "REGENERATE",
  ): Promise<void> {
    await this.log({
      userId,
      action: "PROVIDER_CREDENTIAL_ACCESSED",
      resource: "Provider",
      resourceId: providerId,
      severity: action === "UPDATE" ? "critical" : "info",
      metadata: { credentialAction: action },
    });
  }

  /**
   * Log fraud detection trigger
   */
  async logFraudDetectionTriggered(
    paymentId: string,
    riskScore: number,
    reasons: string[],
  ): Promise<void> {
    await this.log({
      action: "FRAUD_DETECTION_TRIGGERED",
      resource: "Payment",
      resourceId: paymentId,
      severity: riskScore >= 75 ? "critical" : "warning",
      metadata: { riskScore, reasons },
    });
  }

  /**
   * Log manual approval
   */
  async logManualApproval(
    batchId: string,
    userId: string,
    approved: boolean,
    reason?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: approved ? "MANUAL_APPROVAL_GRANTED" : "MANUAL_APPROVAL_DENIED",
      resource: "Batch",
      resourceId: batchId,
      severity: "info",
      metadata: { reason },
    });
  }

  /**
   * Log user login
   */
  async logUserLogin(
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: "USER_LOGIN",
      resource: "User",
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: { timestamp: new Date() },
    });
  }

  /**
   * Log user logout
   */
  async logUserLogout(userId: string): Promise<void> {
    await this.log({
      userId,
      action: "USER_LOGOUT",
      resource: "User",
      resourceId: userId,
    });
  }

  /**
   * Log permission change
   */
  async logPermissionChanged(
    targetUserId: string,
    changedBy: string,
    oldRole: string,
    newRole: string,
  ): Promise<void> {
    await this.log({
      userId: changedBy,
      action: "USER_PERMISSION_CHANGED",
      resource: "User",
      resourceId: targetUserId,
      changes: { oldRole, newRole },
      severity: "warning",
    });
  }

  /**
   * Query audit logs
   */
  async queryLogs(options: AuditQueryOptions) {
    const where: Record<string, any> = {};

    if (options.action) where.action = options.action;
    if (options.userId) where.userId = options.userId;
    if (options.resourceId) where.resourceId = options.resourceId;
    if (options.resource) where.resource = options.resource;

    if (options.startDate || options.endDate) {
      where.createdAt = {};
      if (options.startDate) where.createdAt.gte = options.startDate;
      if (options.endDate) where.createdAt.lte = options.endDate;
    }

    return await db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: options.limit || 100,
      skip: options.offset || 0,
    });
  }

  /**
   * Get audit summary for date range
   */
  async getAuditSummary(startDate: Date, endDate: Date) {
    const logs = await db.auditLog.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
    });

    // Group by action
    const byAction: Record<string, number> = {};
    logs.forEach((log) => {
      byAction[log.action] = (byAction[log.action] || 0) + 1;
    });

    // Group by user
    const byUser: Record<string, number> = {};
    logs.forEach((log) => {
      if (log.userId) {
        byUser[log.userId] = (byUser[log.userId] || 0) + 1;
      }
    });

    // Group by resource
    const byResource: Record<string, number> = {};
    logs.forEach((log) => {
      byResource[log.resource] = (byResource[log.resource] || 0) + 1;
    });

    return {
      totalEvents: logs.length,
      byAction,
      byUser,
      byResource,
      dateRange: { startDate, endDate },
    };
  }

  /**
   * Mask phone number for logging
   */
  private maskPhoneNumber(phoneNumber: string): string {
    if (phoneNumber.length < 4) return "***";
    return (
      phoneNumber.substring(0, 2) +
      "*".repeat(phoneNumber.length - 4) +
      phoneNumber.slice(-2)
    );
  }

  /**
   * Export audit logs for compliance
   */
  async exportLogs(
    startDate: Date,
    endDate: Date,
    format: "csv" | "json" = "json",
  ) {
    const logs = await this.queryLogs({ startDate, endDate, limit: 100000 });

    if (format === "csv") {
      // Convert to CSV
      const headers = [
        "Timestamp",
        "Action",
        "Resource",
        "User",
        "ResourceId",
        "Changes",
      ];
      const rows = logs.map((log) => [
        log.createdAt.toISOString(),
        log.action,
        log.resource,
        log.userId || "SYSTEM",
        log.resourceId,
        log.changes || "",
      ]);

      const csv = [headers, ...rows]
        .map((row) => row.map((cell) => `"${cell}"`).join(","))
        .join("\n");
      return csv;
    } else {
      return JSON.stringify(logs, null, 2);
    }
  }
}

export const auditLogger = new AuditLogger();
