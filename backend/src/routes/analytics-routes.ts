import { Router, Request, Response } from "express";
import { authenticate, authorize } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics-service";
import { asyncHandler } from "@/utils/errors";

const router = Router();

// All analytics routes require authentication
router.use(authenticate);

/**
 * GET /api/analytics/summary
 * Get quick summary of key metrics
 */
router.get(
  "/summary",
  asyncHandler(async (req: Request, res: Response) => {
    const overview = await analyticsService.getSystemOverview();
    const distribution = await analyticsService.getPaymentDistribution();
    const summary = {
      overview,
      distribution,
      timestamp: new Date(),
    };
    res.json({ status: "success", data: summary });
  }),
);

/**
 * GET /api/analytics/overview
 * Get system overview statistics
 */
router.get(
  "/overview",
  asyncHandler(async (req: Request, res: Response) => {
    const overview = await analyticsService.getSystemOverview();
    res.json({ status: "success", data: overview });
  }),
);

/**
 * GET /api/analytics/batch-metrics
 * Get batch processing metrics
 */
router.get(
  "/batch-metrics",
  asyncHandler(async (req: Request, res: Response) => {
    const metrics = await analyticsService.getBatchMetrics();
    res.json({ status: "success", data: metrics });
  }),
);

/**
 * GET /api/analytics/payment-distribution
 * Get payment status distribution
 */
router.get(
  "/payment-distribution",
  asyncHandler(async (req: Request, res: Response) => {
    const distribution = await analyticsService.getPaymentDistribution();
    res.json({ status: "success", data: distribution });
  }),
);

/**
 * GET /api/analytics/reconciliation-metrics
 * Get reconciliation metrics
 */
router.get(
  "/reconciliation-metrics",
  asyncHandler(async (req: Request, res: Response) => {
    const metrics = await analyticsService.getReconciliationMetrics();
    res.json({ status: "success", data: metrics });
  }),
);

/**
 * GET /api/analytics/recent-activity
 * Get recent user activity
 */
router.get(
  "/recent-activity",
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const activity = await analyticsService.getRecentActivity(limit);
    res.json({ status: "success", data: activity });
  }),
);

/**
 * GET /api/analytics/error-rate
 * Get error rate for the last N days
 */
router.get(
  "/error-rate",
  asyncHandler(async (req: Request, res: Response) => {
    const days = Math.min(parseInt(req.query.days as string) || 30, 365);
    const errorRate = await analyticsService.getErrorRate(days);
    res.json({ status: "success", data: errorRate });
  }),
);

/**
 * GET /api/analytics/top-users
 * Get top performing users (ADMIN only)
 */
router.get(
  "/top-users",
  authorize(["ADMIN"]),
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
    const topUsers = await analyticsService.getTopUsers(limit);
    res.json({ status: "success", data: topUsers });
  }),
);

/**
 * GET /api/analytics/dashboard
 * Get full admin dashboard with real aggregated data (ADMIN only)
 */
router.get(
  "/dashboard",
  authorize(["ADMIN"]),
  asyncHandler(async (req: Request, res: Response) => {
    const dashboard = await analyticsService.getAdminDashboard();
    res.json({ status: "success", data: dashboard });
  }),
);

export default router;
