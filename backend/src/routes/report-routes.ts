import { Router } from "express";
import { reportController } from "@/controllers/report-controller";
import { authenticate, authorize } from "@/middleware/auth";

const router = Router();

// All report routes require authentication
router.use(authenticate);

/**
 * POST /api/reports/excel/:batchId
 * Generate Excel report
 */
router.post(
  "/excel/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  reportController.generateExcel,
);

/**
 * POST /api/reports/pdf/:batchId
 * Generate PDF report
 */
router.post(
  "/pdf/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  reportController.generatePdf,
);

/**
 * GET /api/reports/:batchId
 * Get report
 */
router.get("/:batchId", reportController.getReport);

/**
 * GET /api/reports/:batchId/download/:type
 * Download report file
 */
router.get("/:batchId/download/:type", reportController.downloadReport);

export default router;
