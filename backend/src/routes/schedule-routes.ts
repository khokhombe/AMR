import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import BatchSchedulingService from "@/services/batch-scheduling.service";
import { logger } from "@/utils/logger";

const router = Router();

/**
 * Batch Scheduling Routes
 * Base path: /api/schedules
 */

/**
 * GET /api/schedules
 * Get user's scheduled batches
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

      let schedules = [];
      try {
        schedules = await BatchSchedulingService.getUserSchedules(userId);
      } catch (serviceError) {
        // Service error - return empty array as fallback
        logger.warn(
          `Batch scheduling service error: ${serviceError}, returning empty list`,
        );
      }

      res.json({
        success: true,
        data: schedules,
        count: schedules.length,
      });
    } catch (error) {
      logger.error(`Failed to get schedules: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get schedules",
      });
    }
  },
);

/**
 * POST /api/schedules
 * Create a new scheduled batch
 */
router.post(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        batchName,
        frequency,
        time,
        dayOfWeek,
        dayOfMonth,
        timezone,
        enabled,
        importUrl,
        templateId,
      } = req.body;

      if (!batchName || !frequency) {
        return res.status(400).json({
          success: false,
          error: "Missing required fields: batchName, frequency",
        });
      }

      const schedule = await BatchSchedulingService.createSchedule(
        (req as any).user.id,
        batchName,
        {
          frequency: frequency as any,
          time,
          dayOfWeek,
          dayOfMonth,
          timezone,
          enabled: enabled !== false,
          importUrl,
          templateId,
        },
      );

      res.status(201).json({
        success: true,
        data: schedule,
        message: "Schedule created successfully",
      });
    } catch (error) {
      logger.error(`Failed to create schedule: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to create schedule",
      });
    }
  },
);

/**
 * PUT /api/schedules/:id
 * Update scheduled batch
 */
router.put(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await BatchSchedulingService.updateSchedule(
        req.params.id,
        req.body,
      );

      res.json({
        success: true,
        data: schedule,
        message: "Schedule updated successfully",
      });
    } catch (error) {
      logger.error(`Failed to update schedule: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to update schedule",
      });
    }
  },
);

/**
 * DELETE /api/schedules/:id
 * Delete scheduled batch
 */
router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await BatchSchedulingService.deleteSchedule(req.params.id);

      res.json({
        success: true,
        message: "Schedule deleted successfully",
      });
    } catch (error) {
      logger.error(`Failed to delete schedule: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to delete schedule",
      });
    }
  },
);

/**
 * POST /api/schedules/:id/toggle
 * Enable/disable schedule
 */
router.post(
  "/:id/toggle",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { enabled } = req.body;

      if (enabled === undefined) {
        return res.status(400).json({
          success: false,
          error: "Enabled parameter is required",
        });
      }

      const schedule = await BatchSchedulingService.toggleSchedule(
        req.params.id,
        enabled,
      );

      res.json({
        success: true,
        data: schedule,
        message: `Schedule ${enabled ? "enabled" : "disabled"}`,
      });
    } catch (error) {
      logger.error(`Failed to toggle schedule: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to toggle schedule",
      });
    }
  },
);

export default router;
