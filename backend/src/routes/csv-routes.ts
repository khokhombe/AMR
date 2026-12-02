import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "@/middleware/auth";
import CsvValidatorService from "@/services/csv-validator.service";
import { logger } from "@/utils/logger";
import prisma from "@/config/db";

const router = Router();

/**
 * CSV Import Routes
 * Base path: /api/csv
 */

/**
 * POST /api/csv/validate
 * Validate CSV file content
 */
router.post(
  "/validate",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { csvContent, templateId } = req.body;

      if (!csvContent) {
        return res.status(400).json({
          success: false,
          error: "CSV content is required",
        });
      }

      const result = await CsvValidatorService.validateCsvFile(
        csvContent,
        templateId,
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      logger.error(`CSV validation failed: ${error}`);
      res.status(500).json({
        success: false,
        error: "CSV validation failed",
      });
    }
  },
);

/**
 * POST /api/csv/validate-with-fixes
 * Validate CSV and suggest auto-fixes
 */
router.post(
  "/validate-with-fixes",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { csvContent, templateId } = req.body;

      if (!csvContent) {
        return res.status(400).json({
          success: false,
          error: "CSV content is required",
        });
      }

      const result = await CsvValidatorService.validateCsvFile(
        csvContent,
        templateId,
      );

      // Get fixable errors
      const fixableErrors = result.errors.filter((e) => e.fixable);

      // Apply auto-fixes if requested
      let fixedContent = csvContent;
      if (fixableErrors.length > 0) {
        fixedContent = CsvValidatorService.applyAutoFixes(
          csvContent,
          fixableErrors,
        );
      }

      res.json({
        success: true,
        data: {
          ...result,
          fixableErrorCount: fixableErrors.length,
          fixedContent: fixableErrors.length > 0 ? fixedContent : null,
        },
      });
    } catch (error) {
      logger.error(`CSV validation with fixes failed: ${error}`);
      res.status(500).json({
        success: false,
        error: "CSV validation failed",
      });
    }
  },
);

/**
 * GET /api/csv/templates
 * Get available CSV templates
 */
router.get(
  "/templates",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const templates = await prisma.csvTemplate.findMany({
        where: {
          isDefault: true, // System templates
        },
        orderBy: { isDefault: "desc" },
      });

      res.json({
        success: true,
        data: templates,
        count: templates.length,
      });
    } catch (error) {
      logger.error(`Failed to get CSV templates: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to get CSV templates",
      });
    }
  },
);

/**
 * POST /api/csv/templates
 * Create custom CSV template
 */
router.post(
  "/templates",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, description, columns } = req.body;

      if (!name || !columns) {
        return res.status(400).json({
          success: false,
          error: "Missing required fields: name, columns",
        });
      }

      const template = await prisma.csvTemplate.create({
        data: {
          name,
          description,
          columns,
          isDefault: false,
        },
      });

      res.status(201).json({
        success: true,
        data: template,
        message: "Template created successfully",
      });
    } catch (error) {
      logger.error(`Failed to create CSV template: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to create CSV template",
      });
    }
  },
);

/**
 * PUT /api/csv/templates/:id
 * Update CSV template
 */
router.put(
  "/templates/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { name, description, columnMapping } = req.body;

      const template = await prisma.csvTemplate.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(description && { description }),
          ...(columnMapping && { columnMapping }),
        },
      });

      res.json({
        success: true,
        data: template,
        message: "Template updated successfully",
      });
    } catch (error) {
      logger.error(`Failed to update CSV template: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to update CSV template",
      });
    }
  },
);

/**
 * DELETE /api/csv/templates/:id
 * Delete CSV template
 */
router.delete(
  "/templates/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      await prisma.csvTemplate.delete({
        where: { id },
      });

      res.json({
        success: true,
        message: "Template deleted successfully",
      });
    } catch (error) {
      logger.error(`Failed to delete CSV template: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to delete CSV template",
      });
    }
  },
);

/**
 * POST /api/csv/save-template-preference
 * Save user's preferred template
 */
router.post(
  "/save-template-preference",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { templateId } = req.body;

      if (!templateId) {
        return res.status(400).json({
          success: false,
          error: "Template ID is required",
        });
      }

      const pref = await prisma.userCsvTemplate.upsert({
        where: {
          userId_templateId: {
            userId: (req as any).user.id,
            templateId,
          },
        },
        create: {
          userId: (req as any).user.id,
          templateId,
        },
        update: {
          lastUsedAt: new Date(),
        },
      });

      res.json({
        success: true,
        data: pref,
        message: "Template preference saved",
      });
    } catch (error) {
      logger.error(`Failed to save template preference: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to save template preference",
      });
    }
  },
);

export default router;
