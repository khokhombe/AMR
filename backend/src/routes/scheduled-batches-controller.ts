import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import { scheduledBatchService } from "@/services/scheduled-batch-service";
import { logger } from "@/utils/logger";

const router = Router();

/**
 * Scheduled Batch Routes
 * Base path: /api/scheduled-batches
 */

/**
 * POST /api/scheduled-batches
 * Create a new scheduled batch
 */
router.post(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { batchId, schedule } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      if (!batchId || !schedule) {
        return res.status(400).json({
          error: "Missing required fields: batchId, schedule",
        });
      }

      const scheduled = await scheduledBatchService.createScheduledBatch(
        batchId,
        schedule,
        userId,
      );

      logger.info("Scheduled batch created", { id: scheduled.id, batchId });

      res.status(201).json({
        success: true,
        message: "Scheduled batch created",
        data: scheduled,
      });
    } catch (error: any) {
      logger.error("Error creating scheduled batch", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/scheduled-batches
 * List all scheduled batches for the user
 */
router.get(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const limit = parseInt(req.query.limit as string) || 50;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const scheduled = await scheduledBatchService.listScheduledBatches(
        userId,
        limit,
      );

      res.json({
        success: true,
        data: scheduled,
        count: scheduled.length,
      });
    } catch (error: any) {
      logger.error("Error listing scheduled batches", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/scheduled-batches/:id
 * Get scheduled batch details
 */
router.get(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const scheduled = await scheduledBatchService.getScheduledBatch(id);

      if (!scheduled) {
        return res.status(404).json({ error: "Scheduled batch not found" });
      }

      res.json({
        success: true,
        data: scheduled,
      });
    } catch (error: any) {
      logger.error("Error fetching scheduled batch", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * PUT /api/scheduled-batches/:id
 * Update scheduled batch (pause/resume)
 */
router.put(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;

      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          error: "Invalid request. Provide isActive boolean.",
        });
      }

      if (isActive) {
        await scheduledBatchService.resumeScheduledBatch(id);
      } else {
        await scheduledBatchService.stopScheduledBatch(id);
      }

      const scheduled = await scheduledBatchService.getScheduledBatch(id);

      logger.info("Scheduled batch updated", { id, isActive });

      res.json({
        success: true,
        message: isActive ? "Resumed" : "Paused",
        data: scheduled,
      });
    } catch (error: any) {
      logger.error("Error updating scheduled batch", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * DELETE /api/scheduled-batches/:id
 * Delete scheduled batch
 */
router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      await scheduledBatchService.deleteScheduledBatch(id);

      logger.info("Scheduled batch deleted", { id });

      res.json({
        success: true,
        message: "Scheduled batch deleted",
      });
    } catch (error: any) {
      logger.error("Error deleting scheduled batch", { error });
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
