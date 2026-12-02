import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Webhook Management Service
 * Handles webhook registration, delivery, and retry logic
 * Enables real-time event integration with external systems
 */

export interface WebhookPayload {
  event: string; // batch.completed, payment.success, payment.failed, etc.
  data: Record<string, any>;
  timestamp: Date;
  webhookId?: string;
}

export interface WebhookSignature {
  signature: string;
  timestamp: string;
  nonce: string;
}

export class WebhookService {
  private static readonly MAX_RETRIES = 5;
  private static readonly RETRY_DELAY_SECONDS = [60, 300, 900, 3600, 86400]; // 1m, 5m, 15m, 1h, 24h

  /**
   * Register a webhook endpoint
   */
  static async registerWebhook(
    userId: string,
    url: string,
    events: string[],
    secret?: string,
  ) {
    try {
      // Validate webhook URL
      try {
        new URL(url);
      } catch {
        throw new Error("Invalid webhook URL");
      }

      // Generate webhook secret if not provided
      const webhookSecret = secret || crypto.randomBytes(32).toString("hex");

      const webhook = await prisma.webhookEndpoint.create({
        data: {
          userId,
          url,
          events,
          secret: webhookSecret,
          isActive: true,
          lastFiredAt: null,
          failureCount: 0,
        },
      });

      logger.info(`Webhook registered: ${webhook.id}`, {
        userId,
        url,
        events,
      });

      return webhook;
    } catch (error) {
      logger.error(`Failed to register webhook: ${error}`);
      throw error;
    }
  }

  /**
   * Update webhook configuration
   */
  static async updateWebhook(
    webhookId: string,
    updates: {
      url?: string;
      events?: string[];
      isActive?: boolean;
    },
  ) {
    try {
      const webhook = await prisma.webhookEndpoint.update({
        where: { id: webhookId },
        data: {
          ...(updates.url && { url: updates.url }),
          ...(updates.events && { events: updates.events }),
          ...(updates.isActive !== undefined && { isActive: updates.isActive }),
        },
      });

      logger.info(`Webhook updated: ${webhookId}`);
      return webhook;
    } catch (error) {
      logger.error(`Failed to update webhook: ${error}`);
      throw error;
    }
  }

  /**
   * Get user's webhooks
   */
  static async getUserWebhooks(userId: string) {
    try {
      const webhooks = await prisma.webhookEndpoint.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });

      return webhooks;
    } catch (error) {
      logger.error(`Failed to get user webhooks: ${error}`);
      throw error;
    }
  }

  /**
   * Delete webhook
   */
  static async deleteWebhook(webhookId: string) {
    try {
      await prisma.webhookEndpoint.delete({
        where: { id: webhookId },
      });

      logger.info(`Webhook deleted: ${webhookId}`);
    } catch (error) {
      logger.error(`Failed to delete webhook: ${error}`);
      throw error;
    }
  }

  /**
   * Trigger webhook delivery
   */
  static async triggerWebhook(event: string, data: Record<string, any>) {
    try {
      // Find all webhooks subscribed to this event
      const webhooks = await prisma.webhookEndpoint.findMany({
        where: {
          enabled: true,
          events: {
            has: event,
          },
        },
      });

      logger.info(`Triggering ${event} to ${webhooks.length} webhooks`);

      const payload: WebhookPayload = {
        event,
        data,
        timestamp: new Date(),
      };

      // Deliver to each webhook
      for (const webhook of webhooks) {
        await this.deliverWebhook(webhook.id, payload);
      }
    } catch (error) {
      logger.error(`Failed to trigger webhooks: ${error}`);
      throw error;
    }
  }

  /**
   * Deliver webhook with retry logic
   */
  private static async deliverWebhook(
    webhookId: string,
    payload: WebhookPayload,
  ) {
    try {
      const webhook = await prisma.webhookEndpoint.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) {
        logger.warn(`Webhook not found: ${webhookId}`);
        return;
      }

      // Generate signature
      const signature = this.generateSignature(payload, webhook.secret);

      // Attempt delivery
      try {
        const response = await fetch(webhook.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Webhook-Signature": signature.signature,
            "X-Webhook-Timestamp": signature.timestamp,
            "X-Webhook-Nonce": signature.nonce,
          },
          body: JSON.stringify(payload),
          timeout: 10000,
        });

        if (response.ok) {
          // Success
          await prisma.webhookEndpoint.update({
            where: { id: webhookId },
            data: {
              lastFiredAt: new Date(),
              failureCount: 0,
              lastStatus: 200,
              isActive: true,
            },
          });

          logger.info(`Webhook delivered: ${webhookId} (${payload.event})`);
        } else {
          // Failure - schedule retry
          await this.scheduleRetry(webhookId, payload, response.status);
        }
      } catch (fetchError) {
        // Network error - schedule retry
        await this.scheduleRetry(webhookId, payload, 0);
      }
    } catch (error) {
      logger.error(`Failed to deliver webhook: ${error}`);
    }
  }

  /**
   * Schedule retry with exponential backoff
   */
  private static async scheduleRetry(
    webhookId: string,
    payload: WebhookPayload,
    statusCode: number,
  ) {
    try {
      const webhook = await prisma.webhookEndpoint.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) return;

      const failureCount = webhook.failureCount + 1;

      // Update webhook status
      await prisma.webhookEndpoint.update({
        where: { id: webhookId },
        data: {
          failureCount,
          lastStatus: statusCode,
          isActive: failureCount < this.MAX_RETRIES,
        },
      });

      if (failureCount >= this.MAX_RETRIES) {
        logger.error(`Webhook permanently failed (max retries): ${webhookId}`);
        return;
      }

      // Calculate retry delay
      const delaySeconds =
        this.RETRY_DELAY_SECONDS[failureCount - 1] ||
        this.RETRY_DELAY_SECONDS[this.MAX_RETRIES - 1];
      const retryAt = new Date(Date.now() + delaySeconds * 1000);

      logger.info(`Webhook retry scheduled: ${webhookId} in ${delaySeconds}s`, {
        attemptNumber: failureCount,
      });

      // TODO: Implement actual retry scheduling (background job)
      // For now, this is just logged
      // In production, use a job queue like Bull or Agenda
    } catch (error) {
      logger.error(`Failed to schedule webhook retry: ${error}`);
    }
  }

  /**
   * Generate webhook signature for verification
   */
  private static generateSignature(
    payload: WebhookPayload,
    secret: string,
  ): WebhookSignature {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomBytes(16).toString("hex");

    const signedContent = `${timestamp}.${nonce}.${JSON.stringify(payload)}`;
    const signature = crypto
      .createHmac("sha256", secret)
      .update(signedContent)
      .digest("hex");

    return { signature, timestamp, nonce };
  }

  /**
   * Verify webhook signature (for incoming webhooks)
   */
  static verifySignature(
    payload: string,
    signature: string,
    timestamp: string,
    nonce: string,
    secret: string,
  ): boolean {
    try {
      // Check timestamp is recent (within 5 minutes)
      const webhookTime = parseInt(timestamp);
      const now = Math.floor(Date.now() / 1000);
      if (Math.abs(now - webhookTime) > 300) {
        logger.warn("Webhook timestamp is stale");
        return false;
      }

      const signedContent = `${timestamp}.${nonce}.${payload}`;
      const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(signedContent)
        .digest("hex");

      return signature === expectedSignature;
    } catch (error) {
      logger.error(`Webhook signature verification failed: ${error}`);
      return false;
    }
  }

  /**
   * Get webhook delivery history
   */
  static async getWebhookHistory(webhookId: string, limit: number = 50) {
    try {
      const webhook = await prisma.webhookEndpoint.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) {
        throw new Error("Webhook not found");
      }

      return {
        webhook: {
          id: webhook.id,
          url: webhook.url,
          isActive: webhook.isActive,
          lastFiredAt: webhook.lastFiredAt,
          failureCount: webhook.failureCount,
          lastStatus: webhook.lastStatus,
        },
        stats: {
          totalAttempts: webhook.lastStatus ? webhook.failureCount + 1 : 0,
          failureCount: webhook.failureCount,
          successRate:
            webhook.lastStatus === 200
              ? (
                  (webhook.failureCount / (webhook.failureCount + 1)) *
                  100
                ).toFixed(2) + "%"
              : "0%",
        },
      };
    } catch (error) {
      logger.error(`Failed to get webhook history: ${error}`);
      throw error;
    }
  }

  /**
   * Test webhook delivery
   */
  static async testWebhook(webhookId: string) {
    try {
      const webhook = await prisma.webhookEndpoint.findUnique({
        where: { id: webhookId },
      });

      if (!webhook) {
        throw new Error("Webhook not found");
      }

      const testPayload: WebhookPayload = {
        event: "test",
        data: {
          message: "This is a test webhook delivery",
          timestamp: new Date(),
        },
        timestamp: new Date(),
      };

      const signature = this.generateSignature(testPayload, webhook.secret);

      const response = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": signature.signature,
          "X-Webhook-Timestamp": signature.timestamp,
          "X-Webhook-Nonce": signature.nonce,
        },
        body: JSON.stringify(testPayload),
        timeout: 10000,
      });

      const success = response.ok;

      logger.info(`Webhook test: ${webhookId} (${response.status})`);

      return {
        success,
        statusCode: response.status,
        statusText: response.statusText,
        responseTime: response.headers.get("content-length")
          ? "success"
          : "no response",
      };
    } catch (error) {
      logger.error(`Webhook test failed: ${error}`);
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  }
}

export default WebhookService;
