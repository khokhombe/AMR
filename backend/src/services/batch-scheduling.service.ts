import { PrismaClient } from "@prisma/client";
import cron from "node-cron";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Batch Scheduling Service
 * Handles recurring batch imports via cron jobs
 * Supports hourly, daily, weekly, monthly schedules
 */

export interface ScheduleConfig {
  frequency: "ONCE" | "HOURLY" | "DAILY" | "WEEKLY" | "MONTHLY";
  time?: string; // HH:mm format
  dayOfWeek?: number; // 0-6 (Sunday-Saturday) for WEEKLY
  dayOfMonth?: number; // 1-31 for MONTHLY
  timezone?: string;
  enabled: boolean;
  importUrl?: string; // URL to fetch CSV from
  templateId?: string;
}

export class BatchSchedulingService {
  private static schedules = new Map<string, cron.ScheduledTask>();

  /**
   * Create scheduled batch import
   */
  static async createSchedule(
    userId: string,
    batchName: string,
    config: ScheduleConfig,
  ) {
    try {
      const schedule = await prisma.batchSchedule.create({
        data: {
          name: batchName,
          frequency: config.frequency,
          timeOfDay: config.time,
          dayOfWeek: config.dayOfWeek,
          dayOfMonth: config.dayOfMonth,
          isActive: config.enabled,
          templateId: config.templateId,
          lastRun: null,
          nextRun: this.calculateNextRun(config),
          createdBy: userId,
        },
      });

      logger.info(`Batch schedule created: ${schedule.id}`, {
        userId,
        frequency: config.frequency,
      });

      // Schedule the job if enabled
      if (config.enabled) {
        await this.scheduleJob(schedule.id, config);
      }

      return schedule;
    } catch (error) {
      logger.error(`Failed to create batch schedule: ${error}`);
      throw error;
    }
  }

  /**
   * Update scheduled batch
   */
  static async updateSchedule(
    scheduleId: string,
    updates: Partial<ScheduleConfig>,
  ) {
    try {
      const schedule = await prisma.batchSchedule.findUnique({
        where: { id: scheduleId },
      });

      if (!schedule) {
        throw new Error("Schedule not found");
      }

      // Stop existing job
      this.cancelJob(scheduleId);

      // Update schedule
      const updated = await prisma.batchSchedule.update({
        where: { id: scheduleId },
        data: {
          ...(updates.frequency && { frequency: updates.frequency }),
          ...(updates.time && { timeOfDay: updates.time }),
          ...(updates.dayOfWeek && { dayOfWeek: updates.dayOfWeek }),
          ...(updates.dayOfMonth && { dayOfMonth: updates.dayOfMonth }),
          ...(updates.timezone && { timezone: updates.timezone }),
          ...(updates.enabled !== undefined && { enabled: updates.enabled }),
          ...(updates.importUrl && { importUrl: updates.importUrl }),
          ...(updates.templateId && { templateId: updates.templateId }),
          nextRun: this.calculateNextRun(updates as ScheduleConfig),
        },
      });

      // Reschedule if enabled
      if (updated.enabled) {
        await this.scheduleJob(scheduleId, updates as ScheduleConfig);
      }

      logger.info(`Batch schedule updated: ${scheduleId}`);
      return updated;
    } catch (error) {
      logger.error(`Failed to update batch schedule: ${error}`);
      throw error;
    }
  }

  /**
   * Schedule a cron job
   */
  private static async scheduleJob(scheduleId: string, config: ScheduleConfig) {
    try {
      const cronExpression = this.generateCronExpression(config);
      logger.info(
        `Scheduling batch ${scheduleId} with cron: ${cronExpression}`,
      );

      const task = cron.schedule(cronExpression, async () => {
        await this.executeScheduledBatch(scheduleId);
      });

      this.schedules.set(scheduleId, task);
    } catch (error) {
      logger.error(`Failed to schedule job: ${error}`);
      throw error;
    }
  }

  /**
   * Execute a scheduled batch
   */
  private static async executeScheduledBatch(scheduleId: string) {
    try {
      const schedule = await prisma.batchSchedule.findUnique({
        where: { id: scheduleId },
      });

      if (!schedule) {
        logger.warn(`Schedule not found: ${scheduleId}`);
        return;
      }

      logger.info(`Executing scheduled batch: ${schedule.batchName}`);

      // Update last run time
      await prisma.batchSchedule.update({
        where: { id: scheduleId },
        data: {
          lastRun: new Date(),
          nextRun: this.calculateNextRun({
            frequency: schedule.frequency as any,
            time: schedule.timeOfDay || undefined,
            dayOfWeek: schedule.dayOfWeek || undefined,
            dayOfMonth: schedule.dayOfMonth || undefined,
          }),
          executionCount: { increment: 1 },
        },
      });

      // TODO: Implement actual batch import logic
      // This would:
      // 1. Fetch CSV from importUrl (if provided)
      // 2. Validate CSV using CsvValidatorService
      // 3. Create batch with payments
      // 4. Process payments
      // 5. Send notification to user

      logger.info(`Scheduled batch executed: ${schedule.batchName}`);
    } catch (error) {
      logger.error(`Failed to execute scheduled batch: ${error}`);

      // Record failure
      await prisma.batchSchedule.update({
        where: { id: scheduleId },
        data: {
          lastError: (error as Error).message,
        },
      });
    }
  }

  /**
   * Cancel a scheduled job
   */
  static cancelJob(scheduleId: string) {
    const task = this.schedules.get(scheduleId);
    if (task) {
      task.stop();
      this.schedules.delete(scheduleId);
      logger.info(`Job cancelled: ${scheduleId}`);
    }
  }

  /**
   * Generate cron expression from config
   */
  private static generateCronExpression(config: ScheduleConfig): string {
    const time = config.time || "00:00";
    const [hours, minutes] = time.split(":").map(Number);

    switch (config.frequency) {
      case "HOURLY":
        return `0 * * * *`; // Every hour

      case "DAILY":
        return `${minutes} ${hours} * * *`; // At specific time daily

      case "WEEKLY":
        const dayOfWeek = config.dayOfWeek || 0; // Default to Sunday
        return `${minutes} ${hours} * * ${dayOfWeek}`; // At specific time on specific day

      case "MONTHLY":
        const dayOfMonth = config.dayOfMonth || 1; // Default to 1st
        return `${minutes} ${hours} ${dayOfMonth} * *`; // At specific time on specific day of month

      case "ONCE":
      default:
        return `${minutes} ${hours} * * *`; // Run once at specified time
    }
  }

  /**
   * Calculate next run time
   */
  private static calculateNextRun(config: Partial<ScheduleConfig>): Date {
    const now = new Date();
    const nextRun = new Date(now);

    if (!config.time) {
      return nextRun;
    }

    const [hours, minutes] = config.time.split(":").map(Number);
    nextRun.setHours(hours, minutes, 0, 0);

    if (nextRun <= now) {
      switch (config.frequency) {
        case "HOURLY":
          nextRun.setHours(nextRun.getHours() + 1);
          break;

        case "DAILY":
          nextRun.setDate(nextRun.getDate() + 1);
          break;

        case "WEEKLY":
          const dayOfWeek = config.dayOfWeek || 0;
          const currentDay = nextRun.getDay();
          let daysToAdd = dayOfWeek - currentDay;
          if (daysToAdd <= 0) {
            daysToAdd += 7;
          }
          nextRun.setDate(nextRun.getDate() + daysToAdd);
          break;

        case "MONTHLY":
          const dayOfMonth = config.dayOfMonth || 1;
          nextRun.setMonth(nextRun.getMonth() + 1);
          nextRun.setDate(dayOfMonth);
          break;
      }
    }

    return nextRun;
  }

  /**
   * Get all schedules for user
   */
  static async getUserSchedules(userId: string) {
    try {
      const schedules = await prisma.batchSchedule.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });

      return schedules;
    } catch (error) {
      logger.error(`Failed to get user schedules: ${error}`);
      throw error;
    }
  }

  /**
   * Delete schedule
   */
  static async deleteSchedule(scheduleId: string) {
    try {
      this.cancelJob(scheduleId);

      await prisma.batchSchedule.delete({
        where: { id: scheduleId },
      });

      logger.info(`Schedule deleted: ${scheduleId}`);
    } catch (error) {
      logger.error(`Failed to delete schedule: ${error}`);
      throw error;
    }
  }

  /**
   * Enable/disable schedule
   */
  static async toggleSchedule(scheduleId: string, enabled: boolean) {
    try {
      const schedule = await prisma.batchSchedule.findUnique({
        where: { id: scheduleId },
      });

      if (!schedule) {
        throw new Error("Schedule not found");
      }

      if (enabled && !schedule.enabled) {
        // Re-enable
        await this.scheduleJob(scheduleId, {
          frequency: schedule.frequency as any,
          time: schedule.timeOfDay || "00:00",
          dayOfWeek: schedule.dayOfWeek || 0,
          dayOfMonth: schedule.dayOfMonth || 1,
          timezone: schedule.timezone,
          enabled: true,
        });
      } else if (!enabled && schedule.enabled) {
        // Disable
        this.cancelJob(scheduleId);
      }

      const updated = await prisma.batchSchedule.update({
        where: { id: scheduleId },
        data: { isActive: enabled },
      });

      logger.info(
        `Schedule ${enabled ? "enabled" : "disabled"}: ${scheduleId}`,
      );
      return updated;
    } catch (error) {
      logger.error(`Failed to toggle schedule: ${error}`);
      throw error;
    }
  }

  /**
   * Initialize all enabled schedules on startup
   */
  static async initializeSchedules() {
    try {
      const schedules = await prisma.batchSchedule.findMany({
        where: { isActive: true },
      });

      logger.info(`Initializing ${schedules.length} scheduled batches`);

      for (const schedule of schedules) {
        try {
          await this.scheduleJob(schedule.id, {
            frequency: schedule.frequency as any,
            time: schedule.timeOfDay || "00:00",
            dayOfWeek: schedule.dayOfWeek || 0,
            dayOfMonth: schedule.dayOfMonth || 1,
            timezone: schedule.timezone,
            enabled: true,
          });
        } catch (error) {
          logger.warn(`Failed to initialize schedule ${schedule.id}: ${error}`);
        }
      }
    } catch (error) {
      logger.error(`Failed to initialize schedules: ${error}`);
    }
  }
}

export default BatchSchedulingService;
