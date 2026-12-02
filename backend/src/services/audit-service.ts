import { Request } from "express";
import db from "@/config/db";

export interface AuditLogEntry {
  userId?: string;
  action: string;
  resource: string;
  resourceId: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Service for recording audit logs
 * Used to track all sensitive operations for compliance and security
 */
export const auditService = {
  /**
   * Log an action to the audit trail
   */
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          userId: entry.userId,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId,
          changes: entry.changes ? (entry.changes as any) : undefined,
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent,
        },
      });
    } catch (error) {
      // Log to console but don't fail the request
      console.error("Failed to record audit log:", error);
    }
  },

  /**
   * Get audit logs for a specific resource
   */
  async getResourceLogs(resourceId: string, limit: number = 50) {
    return db.auditLog.findMany({
      where: { resourceId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  },

  /**
   * Get audit logs for a specific user
   */
  async getUserLogs(userId: string, limit: number = 100) {
    return db.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  /**
   * Get all audit logs with pagination
   */
  async getAllLogs(skip: number = 0, take: number = 100) {
    const [logs, total] = await Promise.all([
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
        },
      }),
      db.auditLog.count(),
    ]);

    return { logs, total, pages: Math.ceil(total / take) };
  },

  /**
   * Get audit logs for a specific action type
   */
  async getActionLogs(action: string, limit: number = 50) {
    return db.auditLog.findMany({
      where: { action },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  },

  /**
   * Search audit logs by date range
   */
  async getLogsByDateRange(startDate: Date, endDate: Date) {
    return db.auditLog.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  },

  /**
   * Get sensitive operations (payment/reconciliation changes)
   */
  async getSensitiveOperations(limit: number = 100) {
    return db.auditLog.findMany({
      where: {
        action: {
          in: [
            "PAYMENT_SENT",
            "PAYMENT_CONFIRMED",
            "RECONCILIATION_MATCHED",
            "DISCREPANCY_RESOLVED",
            "USER_CREATED",
            "USER_DELETED",
            "USER_ROLE_CHANGED",
            "PASSWORD_CHANGED",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  },
};
