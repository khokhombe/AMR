import { Router, Request, Response, NextFunction } from "express";
import {
  whiteLabelService,
  WhiteLabelUpdate,
} from "@/services/white-label.service";
import { authenticate } from "@/middleware/auth";
import { logger } from "@/utils/logger";

/**
 * White-Label Settings Controller
 * Handles HTTP requests for white-label/tenant customization
 *
 * Endpoints:
 * GET    /api/white-label - Get current settings
 * GET    /api/white-label/branding - Get branding for frontend
 * GET    /api/white-label/css - Get CSS overrides
 * POST   /api/white-label - Create settings (admin only)
 * PATCH  /api/white-label - Update settings (admin only)
 * DELETE /api/white-label - Delete settings (admin only)
 * POST   /api/white-label/verify-domain - Verify custom domain (admin only)
 */

/**
 * Extend Express Request with user property for type safety
 */
interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    organizationId: string;
  };
}

const router = Router();

/**
 * GET /api/white-label
 * Get current white-label settings for organization
 * Public endpoint - returns safe branding info
 */
router.get(
  "/api/white-label",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user?.organizationId;
      if (!organizationId) {
        return res
          .status(401)
          .json({ error: "Unauthorized - no organization" });
      }

      const settings = await whiteLabelService.getSettings(organizationId);
      res.json(settings);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/white-label/branding
 * Get branding object for frontend (colors, logo, company name)
 * Safe to expose to client-side
 */
router.get(
  "/api/white-label/branding",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user?.organizationId;
      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const branding =
        await whiteLabelService.getBrandingForFrontend(organizationId);
      res.json(branding);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/white-label/css
 * Get CSS overrides (sanitized)
 */
router.get(
  "/api/white-label/css",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user?.organizationId;
      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const css = await whiteLabelService.getCSSOverrides(organizationId);
      res.setHeader("Content-Type", "text/css");
      res.send(css || "/* No custom CSS */");
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/white-label
 * Create white-label settings for organization (admin only)
 */
router.post(
  "/api/white-label",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.user;
      const organizationId = user?.organizationId;

      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check admin role
      if (user?.role !== "ADMIN") {
        return res.status(403).json({ error: "Admin role required" });
      }

      const data: WhiteLabelUpdate = req.body;

      // Validate required fields
      if (!data.companyName) {
        return res.status(400).json({ error: "Company name is required" });
      }

      const settings = await whiteLabelService.createSettings(
        organizationId,
        user!.id,
        data,
      );

      logger.info("White-label settings created via API", {
        organizationId,
        userId: user!.id,
      });

      res.status(201).json(settings);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * PATCH /api/white-label
 * Update white-label settings (admin only)
 */
router.patch(
  "/api/white-label",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.user;
      const organizationId = user?.organizationId;

      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check admin role
      if (user?.role !== "ADMIN") {
        return res.status(403).json({ error: "Admin role required" });
      }

      const data: WhiteLabelUpdate = req.body;
      const settings = await whiteLabelService.updateSettings(
        organizationId,
        user!.id,
        data,
      );

      logger.info("White-label settings updated via API", {
        organizationId,
        userId: user!.id,
        changedFields: Object.keys(data),
      });

      res.json(settings);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * DELETE /api/white-label
 * Delete white-label settings and revert to defaults (admin only)
 */
router.delete(
  "/api/white-label",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.user;
      const organizationId = user?.organizationId;

      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check admin role
      if (user?.role !== "ADMIN") {
        return res.status(403).json({ error: "Admin role required" });
      }

      await whiteLabelService.deleteSettings(organizationId, user!.id);

      logger.info("White-label settings deleted via API", {
        organizationId,
        userId: user!.id,
      });

      res.json({ message: "Settings deleted, reverted to defaults" });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/white-label/verify-domain
 * Verify custom domain ownership (admin only)
 */
router.post(
  "/api/white-label/verify-domain",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.user;
      const organizationId = user?.organizationId;

      if (!organizationId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check admin role
      if (user?.role !== "ADMIN") {
        return res.status(403).json({ error: "Admin role required" });
      }

      const verified =
        await whiteLabelService.verifyCustomDomain(organizationId);

      logger.info("Custom domain verification attempted", {
        organizationId,
        userId: user!.id,
        verified,
      });

      res.json({
        verified,
        message: verified ? "Domain verified" : "Verification pending",
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
