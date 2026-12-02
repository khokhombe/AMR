import { Request, Response, NextFunction } from "express";
import { featureFlagService } from "@/services/feature-flag.service";
import { AppError } from "@/utils/errors";
import { logger } from "@/utils/logger";

/**
 * Feature flag middleware
 * Checks if a feature is enabled for the current user's organization/tier
 *
 * Usage: router.post("/endpoint", requireFeature("ADVANCED_REPORTING"), handler)
 */
export const requireFeature = (featureKey: string) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const authReq = req as any;
      const organizationId = authReq.organizationId;
      const userId = authReq.userId;
      const tier = authReq.subscriptionTier;

      const enabled = await featureFlagService.isFeatureEnabled(featureKey, {
        organizationId,
        userId,
        tier,
      });

      if (!enabled) {
        logger.warn(
          `Feature ${featureKey} is not enabled for org ${organizationId}`,
        );
        throw new AppError(
          403,
          `Feature '${featureKey}' is not available for your subscription tier`,
        );
      }

      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
      } else {
        // Fail open: if flag service is down, allow the request
        logger.error(`Feature flag check failed for ${featureKey}:`, error);
        next();
      }
    }
  };
};
