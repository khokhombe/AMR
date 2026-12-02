import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "@/config/index";
import { AppError } from "@/utils/errors";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
  organizationId?: string; // CRITICAL: Added for multi-tenancy isolation
  subscriptionTier?: string; // For feature flag checks
}

/**
 * Authentication middleware
 * Verifies JWT token and loads user organization
 * SECURITY: All downstream code depends on organizationId being set
 */
export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    next(new AppError(401, "No authentication token provided"));
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as {
      userId: string;
      role: string;
    };
    req.userId = decoded.userId;
    req.userRole = decoded.role;

    // CRITICAL: Load user's organization for multi-tenancy isolation
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        organizationId: true,
        isActive: true,
        organization: {
          select: {
            plan: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError(401, "User not found");
    }

    if (!user.isActive) {
      throw new AppError(403, "User account is inactive");
    }

    req.organizationId = user.organizationId;
    req.subscriptionTier = user.organization?.plan;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError(401, "Invalid or expired token"));
  }
};

export const authorize = (allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.userRole || !allowedRoles.includes(req.userRole)) {
      throw new AppError(
        403,
        "You do not have permission to perform this action",
      );
    }
    next();
  };
};
