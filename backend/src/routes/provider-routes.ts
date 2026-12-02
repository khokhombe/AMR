import { Router } from "express";
import { providerController } from "../controllers/provider-controller";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();

// All provider routes require authentication and admin authorization
router.use(authenticate);
router.use(authorize(["ADMIN"]));

/**
 * GET /api/admin/providers
 * List all providers with their configurations
 */
router.get("/", providerController.listProviders);

/**
 * POST /api/admin/providers
 * Create and register a new provider
 */
router.post("/", providerController.createProvider);

/**
 * GET /api/admin/providers/health
 * Get health status of all enabled providers
 */
router.get("/health", providerController.getHealthStatuses);

/**
 * GET /api/admin/providers/:providerId
 * Get provider details by ID
 */
router.get("/:providerId", providerController.getProvider);

/**
 * PATCH /api/admin/providers/:providerId
 * Update provider configuration
 */
router.patch("/:providerId", providerController.updateProvider);

/**
 * DELETE /api/admin/providers/:providerId
 * Delete/remove provider
 */
router.delete("/:providerId", providerController.deleteProvider);

/**
 * POST /api/admin/providers/:providerId/test
 * Test provider credentials
 */
router.post("/:providerId/test", providerController.testProvider);

/**
 * GET /api/admin/providers/:providerId/circuit-breaker
 * Get circuit breaker status for provider
 */
router.get(
  "/:providerId/circuit-breaker",
  providerController.getCircuitBreakerStatus,
);

/**
 * GET /api/admin/providers/:providerId/stats
 * Get provider statistics and performance metrics
 */
router.get("/:providerId/stats", providerController.getProviderStats);

/**
 * POST /api/admin/providers/:providerId/circuit-breaker/reset
 * Reset circuit breaker for provider
 */
router.post(
  "/:providerId/circuit-breaker/reset",
  providerController.resetCircuitBreaker,
);

/**
 * GET /api/admin/fraud/status
 * Get fraud detection statistics and alerts
 */
router.get("/fraud/status", providerController.getFraudStatus);

/**
 * GET /api/admin/reconciliation/pending
 * Get pending reconciliation items
 */
router.get(
  "/reconciliation/pending",
  providerController.getPendingReconciliations,
);

/**
 * POST /api/admin/reconciliation/:reconciliationId/resolve
 * Manually resolve a reconciliation item
 */
router.post(
  "/reconciliation/:reconciliationId/resolve",
  providerController.resolveReconciliation,
);

export default router;
