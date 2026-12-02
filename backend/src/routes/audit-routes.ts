import { Router, Request, Response } from "express";
import { authenticate, authorize } from "@/middleware/auth";
import { auditService } from "@/services/audit-service";
import { asyncHandler, AppError } from "@/utils/errors";

const router = Router();

// All audit routes require authentication and ADMIN role
router.use(authenticate);
router.use(authorize(["ADMIN"]));

/**
 * GET /api/audit/logs
 * Get all audit logs with pagination
 */
router.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const skip = parseInt(req.query.skip as string) || 0;
    const take = Math.min(parseInt(req.query.take as string) || 50, 100);

    const result = await auditService.getAllLogs(skip, take);
    res.json({ status: "success", data: result });
  }),
);

/**
 * GET /api/audit/logs/user/:userId
 * Get audit logs for a specific user
 */
router.get(
  "/user/:userId",
  asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500);

    const logs = await auditService.getUserLogs(userId, limit);
    res.json({ status: "success", data: logs });
  }),
);

/**
 * GET /api/audit/logs/resource/:resourceId
 * Get audit logs for a specific resource
 */
router.get(
  "/resource/:resourceId",
  asyncHandler(async (req: Request, res: Response) => {
    const { resourceId } = req.params;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);

    const logs = await auditService.getResourceLogs(resourceId, limit);
    res.json({ status: "success", data: logs });
  }),
);

/**
 * GET /api/audit/logs/action/:action
 * Get audit logs for a specific action type
 */
router.get(
  "/action/:action",
  asyncHandler(async (req: Request, res: Response) => {
    const { action } = req.params;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);

    const logs = await auditService.getActionLogs(action, limit);
    res.json({ status: "success", data: logs });
  }),
);

/**
 * GET /api/audit/logs/sensitive
 * Get sensitive operations audit log
 */
router.get(
  "/sensitive",
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500);

    const logs = await auditService.getSensitiveOperations(limit);
    res.json({ status: "success", data: logs });
  }),
);

/**
 * GET /api/audit/logs/date-range
 * Get audit logs by date range
 */
router.get(
  "/date-range",
  asyncHandler(async (req: Request, res: Response) => {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      throw new AppError(
        400,
        "startDate and endDate query parameters are required",
      );
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new AppError(400, "Invalid date format");
    }

    const logs = await auditService.getLogsByDateRange(start, end);
    res.json({ status: "success", data: logs });
  }),
);

export default router;
