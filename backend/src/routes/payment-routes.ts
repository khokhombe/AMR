import { Router } from "express";
import { paymentController } from "@/controllers/payment-controller";
import { authenticate, authorize } from "@/middleware/auth";
import { requireFeature } from "@/middleware/feature-flag";

const router = Router();

// All payment routes require authentication
router.use(authenticate);

/**
 * POST /api/payments/process-batch/:batchId
 * Process batch payments (requires payments_send feature)
 */
router.post(
  "/process-batch/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  requireFeature("payments_send"),
  paymentController.processBatch,
);

/**
 * GET /api/payments/batch/:batchId
 * Get batch payments
 */
router.get("/batch/:batchId", paymentController.getBatchPayments);

/**
 * GET /api/payments/:id
 * Get payment by ID
 */
router.get("/:id", paymentController.getPayment);

/**
 * POST /api/payments/:id/confirm
 * Confirm payment
 */
router.post(
  "/:id/confirm",
  authorize(["ADMIN", "FINANCE"]),
  paymentController.confirmPayment,
);

/**
 * POST /api/payments/:id/retry-sms
 * Retry SMS for failed payment
 */
router.post(
  "/:id/retry-sms",
  authorize(["ADMIN", "FINANCE"]),
  paymentController.retrySMS,
);

export default router;
