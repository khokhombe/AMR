import { Request, Response } from "express";
import { authService } from "@/services/auth-service";
import { LoginInput, RegisterInput } from "@/utils/validators";
import { asyncHandler } from "@/utils/errors";

export class AuthController {
  /**
   * Register a new user
   * POST /api/auth/register
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const { email, password, firstName, lastName, role, organizationId } =
      req.body as RegisterInput & { role?: string; organizationId?: string };

    const result = await authService.register(
      email,
      password,
      firstName,
      lastName,
      role,
      organizationId,
    );

    res.status(201).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Login user
   * POST /api/auth/login
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body as LoginInput;

    const result = await authService.login(email, password);

    res.status(200).json({
      status: "success",
      data: result,
    });
  });

  /**
   * Get current user profile
   * GET /api/auth/me
   */
  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Not authenticated",
      });
    }

    const user = await authService.getUserById(userId);

    res.status(200).json({
      status: "success",
      data: { user },
    });
  });

  /**
   * Change password
   * POST /api/auth/change-password
   */
  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { oldPassword, newPassword } = req.body;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Not authenticated",
      });
    }

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        status: "error",
        message: "Old password and new password are required",
      });
    }

    await authService.changePassword(userId, oldPassword, newPassword);

    res.status(200).json({
      status: "success",
      message: "Password changed successfully",
    });
  });

  /**
   * Update user profile
   * PUT /api/auth/profile
   */
  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { firstName, lastName } = req.body;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Not authenticated",
      });
    }

    if (!firstName && !lastName) {
      return res.status(400).json({
        status: "error",
        message: "At least one field (firstName or lastName) is required",
      });
    }

    const updatedUser = await authService.updateProfile(
      userId,
      firstName,
      lastName,
    );

    res.status(200).json({
      status: "success",
      data: updatedUser,
    });
  });
}

export const authController = new AuthController();
