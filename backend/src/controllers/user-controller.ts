import { Request, Response } from "express";
import userService from "@/services/user-service";
import { asyncHandler, AppError } from "@/utils/errors";

export const userController = {
  createUser: asyncHandler(async (req: Request, res: Response) => {
    const { firstName, lastName, email, password, role } = req.body;

    const user = await userService.createUser({
      firstName,
      lastName,
      email,
      password,
      role,
    });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      data: { user },
    });
  }),

  listUsers: asyncHandler(async (req: Request, res: Response) => {
    const users = await userService.listUsers();

    res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: { users },
    });
  }),

  getUserById: asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;

    const user = await userService.getUserById(userId);

    res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: { user },
    });
  }),

  updateUserRole: asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const { role } = req.body;

    if (!["ADMIN", "FINANCE", "VIEWER"].includes(role)) {
      throw new AppError(400, "Invalid role");
    }

    const user = await userService.updateUserRole(userId, role);

    res.status(200).json({
      success: true,
      message: "User role updated successfully",
      data: { user },
    });
  }),

  deleteUser: asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;

    await userService.deleteUser(userId);

    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  }),

  resetPassword: asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      throw new AppError(400, "Password must be at least 6 characters");
    }

    const user = await userService.resetPassword(userId, newPassword);

    res.status(200).json({
      success: true,
      message: "Password reset successfully",
      data: { user },
    });
  }),
};

export default userController;
