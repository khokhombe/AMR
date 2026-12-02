import { CronJob } from "cron";
import prisma from "@/config/db";
import { paymentService } from "@/services/payment-service";
import { batchService } from "@/services/batch-service";
import { logger } from "@/utils/logger";

export interface ScheduledBatch {
  id: string;
  batchId: string;
  schedule: string; // cron expression
  isActive: boolean;
  nextRun: Date;
  lastRun?: Date;
}

class ScheduledBatchService {
  private jobs: Map<string, CronJob> = new Map();

  /**
   * Create a scheduled batch job
   */
  async createScheduledBatch(
    batchId: string,
    schedule: string,
    userId: string,
  ): Promise<ScheduledBatch> {
    try {
      // Validate cron expression
      if (!this.isValidCronExpression(schedule)) {
        throw new Error("Invalid cron expression");
      }

      // Create in database
      const scheduled = await prisma.scheduledBatch.create({
        data: {
          batchId,
          schedule,
          isActive: true,
          userId,
          nextRun: this.calculateNextRun(schedule),
        },
      });

      // Start the job
      this.startScheduledJob(scheduled.id, batchId, schedule);

      logger.info("Scheduled batch created", { id: scheduled.id, batchId });

      return scheduled;
    } catch (error) {
      logger.error("Error creating scheduled batch", { error, batchId });
      throw error;
    }
  }

  /**
   * Start a scheduled job
   */
  private startScheduledJob(
    scheduledId: string,
    batchId: string,
    schedule: string,
  ): void {
    try {
      const job = new CronJob(
        schedule,
        async () => {
          try {
            logger.info("Running scheduled batch", { scheduledId, batchId });

            // Process the batch
            await paymentService.processBatch(batchId);

            // Update last run time
            await prisma.scheduledBatch.update({
              where: { id: scheduledId },
              data: {
                lastRun: new Date(),
                nextRun: this.calculateNextRun(schedule),
              },
            });

            logger.info("Scheduled batch completed", { scheduledId, batchId });
          } catch (error) {
            logger.error("Error executing scheduled batch", {
              error,
              scheduledId,
              batchId,
            });

            // Log the error
            await prisma.scheduledBatchError.create({
              data: {
                scheduledBatchId: scheduledId,
                error: error instanceof Error ? error.message : String(error),
                timestamp: new Date(),
              },
            });
          }
        },
        null,
        true, // start immediately
        "UTC",
      );

      this.jobs.set(scheduledId, job);
    } catch (error) {
      logger.error("Error starting scheduled job", { error, scheduledId });
      throw error;
    }
  }

  /**
   * Stop a scheduled batch job
   */
  async stopScheduledBatch(scheduledId: string): Promise<void> {
    try {
      const job = this.jobs.get(scheduledId);

      if (job) {
        job.stop();
        this.jobs.delete(scheduledId);
      }

      await prisma.scheduledBatch.update({
        where: { id: scheduledId },
        data: { isActive: false },
      });

      logger.info("Scheduled batch stopped", { scheduledId });
    } catch (error) {
      logger.error("Error stopping scheduled batch", { error, scheduledId });
      throw error;
    }
  }

  /**
   * Resume a scheduled batch job
   */
  async resumeScheduledBatch(scheduledId: string): Promise<void> {
    try {
      const scheduled = await prisma.scheduledBatch.findUnique({
        where: { id: scheduledId },
      });

      if (!scheduled) {
        throw new Error("Scheduled batch not found");
      }

      this.startScheduledJob(
        scheduledId,
        scheduled.batchId,
        scheduled.schedule,
      );

      await prisma.scheduledBatch.update({
        where: { id: scheduledId },
        data: { isActive: true },
      });

      logger.info("Scheduled batch resumed", { scheduledId });
    } catch (error) {
      logger.error("Error resuming scheduled batch", { error, scheduledId });
      throw error;
    }
  }

  /**
   * Get all active scheduled batches for initialization
   */
  async initializeAllScheduledBatches(): Promise<void> {
    try {
      const scheduledBatches = await prisma.scheduledBatch.findMany({
        where: { isActive: true },
      });

      logger.info("Initializing scheduled batches", {
        count: scheduledBatches.length,
      });

      for (const scheduled of scheduledBatches) {
        this.startScheduledJob(
          scheduled.id,
          scheduled.batchId,
          scheduled.schedule,
        );
      }
    } catch (error) {
      logger.error("Error initializing scheduled batches", { error });
    }
  }

  /**
   * Get next run time for a cron expression
   */
  private calculateNextRun(cronExpression: string): Date {
    try {
      const job = new CronJob(cronExpression, () => {}, null, false, "UTC");
      const nextRun = job.nextDate();
      return nextRun.toDate();
    } catch (error) {
      logger.warn("Error calculating next run", { error, cronExpression });
      return new Date();
    }
  }

  /**
   * Validate cron expression
   */
  private isValidCronExpression(expression: string): boolean {
    try {
      new CronJob(expression, () => {}, null, false);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get scheduled batch details
   */
  async getScheduledBatch(scheduledId: string) {
    try {
      return await prisma.scheduledBatch.findUnique({
        where: { id: scheduledId },
        include: {
          batch: true,
          errors: {
            orderBy: { timestamp: "desc" },
            take: 10,
          },
        },
      });
    } catch (error) {
      logger.error("Error fetching scheduled batch", { error, scheduledId });
      throw error;
    }
  }

  /**
   * List all scheduled batches for a user
   */
  async listScheduledBatches(userId: string, limit: number = 50) {
    try {
      return await prisma.scheduledBatch.findMany({
        where: { userId },
        include: {
          batch: {
            select: {
              id: true,
              name: true,
              status: true,
            },
          },
        },
        orderBy: { nextRun: "asc" },
        take: limit,
      });
    } catch (error) {
      logger.error("Error listing scheduled batches", { error, userId });
      throw error;
    }
  }

  /**
   * Delete a scheduled batch
   */
  async deleteScheduledBatch(scheduledId: string): Promise<void> {
    try {
      await this.stopScheduledBatch(scheduledId);

      await prisma.scheduledBatch.delete({
        where: { id: scheduledId },
      });

      logger.info("Scheduled batch deleted", { scheduledId });
    } catch (error) {
      logger.error("Error deleting scheduled batch", { error, scheduledId });
      throw error;
    }
  }
}

export const scheduledBatchService = new ScheduledBatchService();
