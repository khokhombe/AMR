import { Request, Response, NextFunction } from "express";
import { FeatureFlagService } from "@/services/feature-flag.service";
import { logger } from "@/utils/logger";

/**
 * Feature Flag Controller
 *
 * Handles HTTP requests for feature flag management:
 * - Get all flags
 * - Check if feature is enabled
 * - Manage organization/user overrides
 * - Initialize default flags
 */

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    role: string;
  };
}

export class FeatureFlagController {
  constructor(private readonly featureFlagService: FeatureFlagService) {}

  /**
   * GET /api/feature-flags
   * Get all feature flags
   */
  getAllFlags = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const flags = await this.featureFlagService.getAllFlags();

      return res.status(200).json({
        success: true,
        data: flags,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/feature-flags/check
   * Check if a feature is enabled for the current organization/user
   *
   * Body:
   * {
   *   "featureKey": "ai_fraud_detection",
   *   "userId": "optional-user-id"
   * }
   */
  checkFeature = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { featureKey, userId } = req.body;

      if (!featureKey) {
        return res.status(400).json({
          success: false,
          error: "featureKey is required",
        });
      }

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      const isEnabled = await this.featureFlagService.isFeatureEnabled(
        featureKey,
        {
          organizationId: req.user.organizationId,
          userId: userId || req.user.id,
        },
      );

      return res.status(200).json({
        success: true,
        data: {
          featureKey,
          enabled: isEnabled,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/feature-flags/:flagKey/override
   * Set an organization or user override for a feature flag
   *
   * Body:
   * {
   *   "enabled": true,
   *   "organizationId": "optional-org-id",
   *   "userId": "optional-user-id",
   *   "reason": "Testing new feature"
   * }
   *
   * Requires admin role
   */
  setOverride = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { flagKey } = req.params;
      const { enabled, organizationId, userId, reason } = req.body;

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      // Check admin role
      if (req.user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          error: "Only admins can set feature flag overrides",
        });
      }

      if (typeof enabled !== "boolean") {
        return res.status(400).json({
          success: false,
          error: "enabled must be a boolean",
        });
      }

      if (!organizationId && !userId) {
        return res.status(400).json({
          success: false,
          error: "Either organizationId or userId must be provided",
        });
      }

      const override = await this.featureFlagService.setOverride(
        flagKey,
        enabled,
        {
          organizationId,
          userId,
          reason,
          createdBy: req.user.id,
        },
      );

      logger.info("Feature flag override set", {
        flagKey,
        organizationId,
        userId,
        enabled,
        adminId: req.user.id,
      });

      return res.status(200).json({
        success: true,
        data: override,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/organizations/:orgId/feature-flags
   * Get all overrides for an organization
   */
  getOrgOverrides = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orgId } = req.params;

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      // Only allow org admins or super admins
      if (req.user.organizationId !== orgId && req.user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          error: "Not authorized to view this organization",
        });
      }

      const overrides = await this.featureFlagService.getOrgOverrides(orgId);

      return res.status(200).json({
        success: true,
        data: overrides,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/users/:userId/feature-flags
   * Get all feature flag overrides for a user
   */
  getUserOverrides = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { userId } = req.params;

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      // Users can only see their own overrides, admins can see anyone's
      if (req.user.id !== userId && req.user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          error: "Not authorized to view this user",
        });
      }

      const overrides = await this.featureFlagService.getUserOverrides(userId);

      return res.status(200).json({
        success: true,
        data: overrides,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/feature-flags/initialize
   * Initialize default feature flags (admin only)
   *
   * This should be run once on application startup
   */
  initializeDefaults = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      // Check admin role
      if (req.user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          error: "Only admins can initialize feature flags",
        });
      }

      await this.featureFlagService.initializeDefaultFlags();

      logger.info("Default feature flags initialized by admin", {
        adminId: req.user.id,
      });

      return res.status(200).json({
        success: true,
        message: "Default feature flags initialized",
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/feature-flags/export
   * Export all flags and overrides (admin only)
   */
  exportFlags = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: "Authentication required",
        });
      }

      // Check admin role
      if (req.user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          error: "Only admins can export feature flags",
        });
      }

      const data = await this.featureFlagService.exportFlags();

      // Set CSV headers for download
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="feature-flags.json"',
      );

      return res.status(200).json(data);
    } catch (error) {
      next(error);
    }
  };
}
