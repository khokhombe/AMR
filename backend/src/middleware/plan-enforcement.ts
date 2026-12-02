import { Request, Response, NextFunction } from "express";
import { PrismaClient, SubscriptionPlan } from "@prisma/client";
import { AppError } from "@/utils/errors";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

/**
 * Usage Limit Enforcement Middleware
 * Blocks actions when organization exceeds its plan limits.
 *
 * Usage: router.post("/endpoint", authenticate, requireWithinLimit, handler)
 */
export const requireWithinLimit = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const authReq = req as any;
    const organizationId = authReq.organizationId;

    if (!organizationId) {
      // No org context — skip enforcement (e.g., during initial setup)
      return next();
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new AppError(404, "Organization not found");
    }

    // Check subscription status
    if (org.subscriptionStatus === "CANCELED") {
      throw new AppError(
        403,
        "Your subscription has been canceled. Please reactivate to continue.",
      );
    }

    if (org.subscriptionStatus === "PAST_DUE") {
      throw new AppError(
        403,
        "Your subscription payment is past due. Please update your payment method.",
      );
    }

    // Check transaction usage limit
    if (
      org.monthlyTransactionLimit > 0 &&
      org.monthlyTransactionUsage >= org.monthlyTransactionLimit
    ) {
      throw new AppError(
        429,
        `Monthly transaction limit reached (${org.monthlyTransactionUsage}/${org.monthlyTransactionLimit}). Please upgrade your plan.`,
      );
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error("Usage limit check failed:", error);
      // Fail open — don't block if the check itself fails
      next();
    }
  }
};

/**
 * Plan Feature Enforcement Middleware
 * Blocks actions that require a specific plan tier.
 *
 * Usage: router.post("/endpoint", authenticate, requirePlan("PROFESSIONAL"), handler)
 */
export const requirePlan = (...allowedPlans: SubscriptionPlan[]) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const authReq = req as any;
      const organizationId = authReq.organizationId;

      if (!organizationId) {
        return next();
      }

      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!org) {
        throw new AppError(404, "Organization not found");
      }

      if (!allowedPlans.includes(org.plan)) {
        throw new AppError(
          403,
          `This feature requires one of the following plans: ${allowedPlans.join(", ")}. Your current plan: ${org.plan}`,
        );
      }

      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
      } else {
        logger.error("Plan check failed:", error);
        next();
      }
    }
  };
};

/**
 * Batch Size Enforcement Middleware
 * Blocks batch creation if it exceeds plan's maxBatchSize.
 */
export const requireBatchSizeLimit = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const authReq = req as any;
    const organizationId = authReq.organizationId;

    if (!organizationId) {
      return next();
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new AppError(404, "Organization not found");
    }

    const planLimit = await prisma.planLimit.findUnique({
      where: { plan: org.plan },
    });

    if (!planLimit) {
      return next();
    }

    // Check batch size from request body
    const batchSize = req.body?.items?.length || req.body?.batchSize || 0;
    if (batchSize > 0 && batchSize > planLimit.maxBatchSize) {
      throw new AppError(
        400,
        `Batch size ${batchSize} exceeds plan limit of ${planLimit.maxBatchSize} items. Please split your batch or upgrade your plan.`,
      );
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error("Batch size check failed:", error);
      next();
    }
  }
};

/**
 * User Count Enforcement Middleware
 * Blocks user creation if at plan's maxUsers limit.
 */
export const requireUserLimit = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const authReq = req as any;
    const organizationId = authReq.organizationId;

    if (!organizationId) {
      return next();
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: { _count: { select: { users: true } } },
    });

    if (!org) {
      throw new AppError(404, "Organization not found");
    }

    const planLimit = await prisma.planLimit.findUnique({
      where: { plan: org.plan },
    });

    if (!planLimit) {
      return next();
    }

    if (org._count.users >= planLimit.maxUsers) {
      throw new AppError(
        400,
        `User limit reached (${org._count.users}/${planLimit.maxUsers}). Please upgrade your plan to add more users.`,
      );
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error("User limit check failed:", error);
      next();
    }
  }
};
