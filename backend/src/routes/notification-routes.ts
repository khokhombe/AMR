import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import NotificationService from "@/services/notification.service";
import { logger } from "@/utils/logger";
import prisma from "@/config/db";

const router = Router();

/**
 * Notification Routes
 * Base path: /api/notifications
 */

/**
 * GET /api/notifications
 * Get user's notifications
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

      let notifications = [];
      try {
        notifications = await NotificationService.getUserNotifications(userId);
      } catch (serviceError) {
        // Service error - return empty array as fallback
        logger.warn(
          `Notification service error: ${serviceError}, returning empty list`,
        );
      }

      res.json({
        success: true,
        data: notifications,
        count: notifications.length,
      });
    } catch (error) {
      logger.error(`Failed to get notifications: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get notifications",
      });
    }
  },
);

/**
 * GET /api/notifications/unread-count
 * Get unread notification count
 */
router.get(
  "/unread-count",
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

      let count = 0;
      try {
        count = await NotificationService.getUnreadCount(userId);
      } catch (serviceError) {
        logger.warn(`Failed to get unread count from service: ${serviceError}`);
      }

      res.json({
        success: true,
        data: { unreadCount: count },
      });
    } catch (error) {
      logger.error(`Failed to get unread count: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get unread count",
      });
    }
  },
);

/**
 * POST /api/notifications/:id/mark-as-read
 * Mark notification as read
 */
router.post(
  "/:id/mark-as-read",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const notification = await NotificationService.markAsRead(req.params.id);

      res.json({
        success: true,
        data: notification,
        message: "Notification marked as read",
      });
    } catch (error) {
      logger.error(`Failed to mark notification as read: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to mark notification as read",
      });
    }
  },
);

/**
 * POST /api/notifications/mark-all-read
 * Mark all notifications as read
 */
router.post(
  "/mark-all-read",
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

      await NotificationService.markAllAsRead(userId);

      res.json({
        success: true,
        message: "All notifications marked as read",
      });
    } catch (error) {
      logger.error(`Failed to mark all notifications as read: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to mark all notifications as read",
      });
    }
  },
);

/**
 * DELETE /api/notifications/:id
 * Delete notification
 */
router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await NotificationService.deleteNotification(req.params.id);

      res.json({
        success: true,
        message: "Notification deleted",
      });
    } catch (error) {
      logger.error(`Failed to delete notification: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to delete notification",
      });
    }
  },
);

/**
 * GET /api/notifications/preferences
 * Get notification preferences
 */
router.get(
  "/preferences",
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

      const preferences = await prisma.notificationPreference.findUnique({
        where: { userId },
      });

      res.json({
        success: true,
        data: preferences || {},
      });
    } catch (error) {
      logger.error(`Failed to get notification preferences: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get notification preferences",
      });
    }
  },
);

/**
 * PUT /api/notifications/preferences
 * Update notification preferences
 */
router.put(
  "/preferences",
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

      const preferences = await NotificationService.updatePreferences(
        userId,
        req.body,
      );

      res.json({
        success: true,
        data: preferences,
        message: "Preferences updated successfully",
      });
    } catch (error) {
      logger.error(`Failed to update notification preferences: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to update notification preferences",
      });
    }
  },
);

export default router;
