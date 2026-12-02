import { Router } from "express";
import { FeatureFlagController } from "../controllers/feature-flag.controller";
import { featureFlagService } from "../services/feature-flag.service";
import { authenticate } from "@/middleware/auth";

const router = Router();

// Use shared singleton service instance
const featureFlagController = new FeatureFlagController(featureFlagService);

/**
 * Feature Flag Routes
 *
 * All routes require authentication
 */

// GET all feature flags
router.get("/", authenticate, featureFlagController.getAllFlags);

// POST check if feature is enabled
router.post("/check", authenticate, featureFlagController.checkFeature);

// POST set override for a flag (admin only)
router.post(
  "/:flagKey/override",
  authenticate,
  featureFlagController.setOverride,
);

// GET organization feature flag overrides
router.get(
  "/organizations/:orgId",
  authenticate,
  featureFlagController.getOrgOverrides,
);

// GET user feature flag overrides
router.get(
  "/users/:userId",
  authenticate,
  featureFlagController.getUserOverrides,
);

// POST initialize default flags (admin only)
router.post(
  "/initialize",
  authenticate,
  featureFlagController.initializeDefaults,
);

// GET export flags (admin only)
router.get("/export", authenticate, featureFlagController.exportFlags);

export default router;
