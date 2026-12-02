import { PrismaClient, NotificationChannel } from "@prisma/client";
import nodemailer from "nodemailer";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Notification Service
 * Handles multi-channel notifications: in-app, email, SMS
 * Respects user preferences and notification scheduling
 */

export interface NotificationPayload {
  userId: string;
  type:
    | "BATCH_COMPLETED"
    | "BATCH_FAILED"
    | "PAYMENT_RECEIVED"
    | "PAYMENT_FAILED"
    | "PROVIDER_DOWN"
    | "PROVIDER_RECOVERED"
    | "RECONCILIATION_COMPLETE"
    | "SECURITY_ALERT"
    | "DAILY_SUMMARY";
  title: string;
  message: string;
  data?: Record<string, any>;
  channels?: NotificationChannel[];
  actionUrl?: string;
  priority?: "low" | "normal" | "high" | "critical";
}

export class NotificationService {
  private static emailTransporter: any;

  /**
   * Initialize email transporter
   */
  static initializeEmail() {
    this.emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "localhost",
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASSWORD
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD,
            }
          : undefined,
    });

    logger.info("Email transporter initialized");
  }

  /**
   * Send notification
   */
  static async sendNotification(payload: NotificationPayload) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          notificationPreferences: true,
        },
      });

      if (!user) {
        logger.warn(`User not found: ${payload.userId}`);
        return;
      }

      // Check user preferences
      const preferences = user.notificationPreferences[0];
      const channelsToUse =
        payload.channels ||
        this.getPreferredChannels(payload.type, preferences);

      // Create notification record
      const notification = await prisma.notification.create({
        data: {
          userId: payload.userId,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          actionUrl: payload.actionUrl,
          data: payload.data,
          read: false,
        },
      });

      // Send through configured channels
      const sendPromises = [];

      if (channelsToUse.includes("IN_APP") && user.email) {
        sendPromises.push(this.sendInAppNotification(notification.id, user.id));
      }

      if (channelsToUse.includes("EMAIL") && user.email) {
        sendPromises.push(this.sendEmailNotification(user.email, payload));
      }

      if (
        channelsToUse.includes("SMS") &&
        (user.phoneNumber || preferences?.smsNumber)
      ) {
        sendPromises.push(
          this.sendSmsNotification(
            user.phoneNumber || preferences?.smsNumber || "",
            payload,
          ),
        );
      }

      if (channelsToUse.includes("WEBHOOK") && preferences?.webhookUrl) {
        sendPromises.push(
          this.sendWebhookNotification(preferences.webhookUrl, payload),
        );
      }

      await Promise.all(sendPromises);

      logger.info(`Notification sent: ${payload.type} to ${user.email}`, {
        notificationId: notification.id,
        channels: channelsToUse,
      });

      return notification;
    } catch (error) {
      logger.error(`Failed to send notification: ${error}`);
      throw error;
    }
  }

  /**
   * Send in-app notification
   */
  private static async sendInAppNotification(
    notificationId: string,
    userId: string,
  ) {
    // In-app notifications are already created in DB
    // Could emit WebSocket event here for real-time delivery
    logger.debug(`In-app notification created: ${notificationId}`);
  }

  /**
   * Send email notification
   */
  private static async sendEmailNotification(
    email: string,
    payload: NotificationPayload,
  ) {
    try {
      if (!this.emailTransporter) {
        logger.warn("Email transporter not initialized");
        return;
      }

      const html = this.generateEmailHtml(payload);

      await this.emailTransporter.sendMail({
        from: process.env.SMTP_FROM || "noreply@mmr.local",
        to: email,
        subject: payload.title,
        html,
        text: payload.message,
      });

      logger.info(`Email notification sent: ${payload.type} to ${email}`);
    } catch (error) {
      logger.error(`Failed to send email notification: ${error}`);
    }
  }

  /**
   * Send SMS notification
   */
  private static async sendSmsNotification(
    phoneNumber: string,
    payload: NotificationPayload,
  ) {
    try {
      // TODO: Integrate with SMS provider (Twilio, Nexmo, etc.)
      // For now, just log
      logger.info(
        `SMS notification queued: ${payload.type} to ${phoneNumber}`,
        {
          message: payload.message.substring(0, 160),
        },
      );
    } catch (error) {
      logger.error(`Failed to send SMS notification: ${error}`);
    }
  }

  /**
   * Send webhook notification
   */
  private static async sendWebhookNotification(
    webhookUrl: string,
    payload: NotificationPayload,
  ) {
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: payload.type,
          title: payload.title,
          message: payload.message,
          data: payload.data,
          timestamp: new Date(),
        }),
      });

      if (!response.ok) {
        logger.warn(`Webhook notification failed: ${response.statusText}`);
      } else {
        logger.info(`Webhook notification sent: ${payload.type}`);
      }
    } catch (error) {
      logger.error(`Failed to send webhook notification: ${error}`);
    }
  }

  /**
   * Generate email HTML
   */
  private static generateEmailHtml(payload: NotificationPayload): string {
    const actionButton = payload.actionUrl
      ? `<a href="${payload.actionUrl}" style="display: inline-block; background: #0066cc; color: white; padding: 10px 20px; border-radius: 4px; text-decoration: none;">View Details</a>`
      : "";

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>${payload.title}</h2>
        <p>${payload.message}</p>
        ${actionButton}
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
        <p style="color: #666; font-size: 12px;">
          Mobile Money Reconciliation (MMR)<br>
          Automated Payment & Reconciliation Platform
        </p>
      </div>
    `;
  }

  /**
   * Get user's preferred notification channels
   */
  private static getPreferredChannels(
    type: string,
    preferences: any,
  ): NotificationChannel[] {
    const defaultChannels: NotificationChannel[] = ["IN_APP", "EMAIL"];

    if (!preferences) {
      return defaultChannels;
    }

    const channels: NotificationChannel[] = [];

    if (preferences.emailEnabled !== false) {
      channels.push("EMAIL");
    }
    if (preferences.smsEnabled) {
      channels.push("SMS");
    }
    if (preferences.webhookEnabled) {
      channels.push("WEBHOOK");
    }

    // Critical alerts always use in-app + email
    if (type === "PROVIDER_DOWN" || type === "SECURITY_ALERT") {
      return ["IN_APP", "EMAIL"];
    }

    // Default to in-app if no other channels
    return channels.length > 0 ? channels : ["IN_APP"];
  }

  /**
   * Get user notifications
   */
  static async getUserNotifications(userId: string) {
    try {
      const notifications = await prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
      });

      return notifications;
    } catch (error) {
      logger.error(`Failed to get user notifications: ${error}`);
      throw error;
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string) {
    try {
      const notification = await prisma.notification.update({
        where: { id: notificationId },
        data: { read: true },
      });

      return notification;
    } catch (error) {
      logger.error(`Failed to mark notification as read: ${error}`);
      throw error;
    }
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(userId: string) {
    try {
      await prisma.notification.updateMany({
        where: { userId, read: false },
        data: { read: true },
      });

      logger.info(`All notifications marked as read: ${userId}`);
    } catch (error) {
      logger.error(`Failed to mark all notifications as read: ${error}`);
      throw error;
    }
  }

  /**
   * Delete notification
   */
  static async deleteNotification(notificationId: string) {
    try {
      await prisma.notification.delete({
        where: { id: notificationId },
      });

      logger.info(`Notification deleted: ${notificationId}`);
    } catch (error) {
      logger.error(`Failed to delete notification: ${error}`);
      throw error;
    }
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(userId: string): Promise<number> {
    try {
      const count = await prisma.notification.count({
        where: {
          userId,
          read: false,
        },
      });

      return count;
    } catch (error) {
      logger.error(`Failed to get unread count: ${error}`);
      throw error;
    }
  }

  /**
   * Update notification preferences
   */
  static async updatePreferences(
    userId: string,
    preferences: {
      emailEnabled?: boolean;
      smsEnabled?: boolean;
      smsNumber?: string;
      webhookEnabled?: boolean;
      webhookUrl?: string;
      dailySummaryTime?: string;
      quietHours?: { start: string; end: string };
    },
  ) {
    try {
      const updated = await prisma.notificationPreference.upsert({
        where: { userId },
        create: {
          userId,
          ...preferences,
        },
        update: preferences,
      });

      logger.info(`Notification preferences updated: ${userId}`);
      return updated;
    } catch (error) {
      logger.error(`Failed to update notification preferences: ${error}`);
      throw error;
    }
  }

  /**
   * Send batch completion notification
   */
  static async notifyBatchCompletion(
    userId: string,
    batchId: string,
    stats: {
      total: number;
      successful: number;
      failed: number;
    },
  ) {
    return this.sendNotification({
      userId,
      type: "BATCH_COMPLETED",
      title: `Batch Processing Complete`,
      message: `${stats.successful}/${stats.total} payments processed successfully`,
      data: {
        batchId,
        stats,
      },
      actionUrl: `/batches/${batchId}`,
      priority: "high",
    });
  }

  /**
   * Send provider alert notification
   */
  static async notifyProviderAlert(
    userId: string,
    providerName: string,
    status: "down" | "recovered" | "degraded",
  ) {
    const typeMap = {
      down: "PROVIDER_DOWN",
      recovered: "PROVIDER_RECOVERED",
      degraded: "PROVIDER_DOWN",
    };

    return this.sendNotification({
      userId,
      type: typeMap[status] as any,
      title: `Provider Alert: ${providerName}`,
      message: `${providerName} is ${status === "recovered" ? "back online" : "experiencing issues"}`,
      channels: ["IN_APP", "EMAIL"],
      priority: status === "down" ? "critical" : "high",
    });
  }
}

export default NotificationService;
