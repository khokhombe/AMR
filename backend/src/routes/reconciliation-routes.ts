import { Router } from "express";
import { reconciliationController } from "@/controllers/reconciliation-controller";
import { authenticate, authorize } from "@/middleware/auth";
import { requireFeature } from "@/middleware/feature-flag";

const router = Router();

// All reconciliation routes require authentication
router.use(authenticate);

/**
 * POST /api/reconciliation/reconcile-batch/:batchId
 * Reconcile batch
 */
router.post(
  "/reconcile-batch/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  reconciliationController.reconcileBatch,
);

/**
 * GET /api/reconciliation/batch/:batchId
 * Get reconciliation details
 */
router.get(
  "/batch/:batchId",
  reconciliationController.getReconciliationDetails,
);

/**
 * GET /api/reconciliation/discrepancies
 * Get unresolved discrepancies (provider statements without payment match)
 */
router.get(
  "/discrepancies",
  reconciliationController.getUnresolvedDiscrepancies,
);

/**
 * GET /api/reconciliation/stats
 * Summary counts: matched, unmatched, total
 */
router.get(
  "/stats",
  reconciliationController.getReconciliationStats,
);

/**
 * POST /api/reconciliation/import-statement
 * Upload CSV, parse, store, and auto-match against payments
 */
router.post(
  "/import-statement",
  authorize(["ADMIN", "FINANCE"]),
  reconciliationController.importStatement,
);

/**
 * POST /api/reconciliation/match/:statementId
 * Manually match a provider statement to a payment
 */
router.post(
  "/match/:statementId",
  authorize(["ADMIN", "FINANCE"]),
  reconciliationController.manualMatch,
);

/**
 * POST /api/reconciliation/import-statement/:batchId
 * Legacy batch-specific statement import
 */
router.post(
  "/import-statement/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  requireFeature("advanced_reconciliation"),
  reconciliationController.importStatementLegacy,
);

/**
 * POST /api/reconciliation/:id/resolve
 * Resolve discrepancy
 */
router.post(
  "/:id/resolve",
  authorize(["ADMIN", "FINANCE"]),
  reconciliationController.resolveDiscrepancy,
);

/**
 * POST /api/reconciliation/auto-resolve/:batchId
 * Auto-resolve minor discrepancies (requires advanced_reconciliation feature)
 */
router.post(
  "/auto-resolve/:batchId",
  authorize(["ADMIN", "FINANCE"]),
  requireFeature("advanced_reconciliation"),
  reconciliationController.autoResolveMinorDiscrepancies,
);

export default router;
