import { Router } from "express";
import { batchController } from "@/controllers/batch-controller";
import { authenticate, authorize } from "@/middleware/auth";
import { requireFeature } from "@/middleware/feature-flag";

const router = Router();

// All batch routes require authentication
router.use(authenticate);

/**
 * POST /api/batches
 * Create new batch
 */
router.post("/", batchController.createBatch);

/**
 * POST /api/batches/:id/upload
 * Upload CSV file to batch
 */
router.post("/:id/upload", batchController.uploadFile);

/**
 * GET /api/batches
 * List all batches
 */
router.get("/", batchController.listBatches);

/**
 * GET /api/batches/:id
 * Get batch by ID
 */
router.get("/:id", batchController.getBatch);

/**
 * GET /api/batches/:id/items
 * Get batch items
 */
router.get("/:id/items", batchController.getBatchItems);

/**
 * GET /api/batches/:id/stats
 * Get batch statistics
 */
router.get("/:id/stats", batchController.getBatchStats);

/**
 * DELETE /api/batches/:id
 * Delete batch (only in DRAFT status)
 */
router.delete(
  "/:id",
  authorize(["ADMIN", "FINANCE"]),
  batchController.deleteBatch,
);

/**
 * POST /api/batches/:id/submit-for-approval
 * Submit batch for approval (requires approval_workflows feature)
 */
router.post(
  "/:id/submit-for-approval",
  authorize(["ADMIN", "FINANCE"]),
  requireFeature("approval_workflows"),
  batchController.submitForApproval,
);

/**
 * POST /api/batches/:id/approve
 * Approve a batch (requires approval_workflows feature)
 */
router.post(
  "/:id/approve",
  authorize(["ADMIN", "FINANCE"]),
  requireFeature("approval_workflows"),
  batchController.approveBatch,
);

/**
 * POST /api/batches/:id/reject
 * Reject a batch (transitions PENDING_APPROVAL -> DRAFT)
 */
router.post(
  "/:id/reject",
  authorize(["ADMIN", "FINANCE"]),
  batchController.rejectBatch,
);

/**
 * GET /api/batches/:id/approvals
 * Get approval history for a batch
 */
router.get("/:id/approvals", batchController.getApprovalHistory);

/**
 * POST /api/batches/:id/retry-failed
 * Retry failed items in a PARTIAL or FAILED batch
 */
router.post(
  "/:id/retry-failed",
  authorize(["ADMIN", "FINANCE"]),
  batchController.retryFailedItems,
);

export default router;
