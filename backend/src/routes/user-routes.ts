import { Router, Response } from "express";
import userController from "@/controllers/user-controller";
import { authenticate, authorize, AuthRequest } from "@/middleware/auth";
import { validateRequest } from "@/middleware/validators";
import {
  createUserSchema,
  updateRoleSchema,
  resetPasswordSchema,
} from "@/utils/validators";
import { bulkUserService } from "@/services/bulk-user-service";
import { asyncHandler, AppError } from "@/utils/errors";

const router = Router();

// All routes require authentication and ADMIN role
router.use(authenticate);
router.use(authorize(["ADMIN"]));

// Create new user
router.post("/", validateRequest(createUserSchema), userController.createUser);

// List all users
router.get("/", userController.listUsers);

// Get user by ID
router.get("/:userId", userController.getUserById);

// Update user role
router.patch(
  "/:userId",
  validateRequest(updateRoleSchema),
  userController.updateUserRole,
);

// Delete user
router.delete("/:userId", userController.deleteUser);

// Reset user password
router.post(
  "/:userId/reset-password",
  validateRequest(resetPasswordSchema),
  userController.resetPassword,
);

/**
 * POST /api/users/bulk/import
 * Bulk import users from CSV
 */
router.post(
  "/bulk/import",
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { csvContent, baseUrl } = req.body;

    if (!csvContent) {
      throw new AppError(400, "csvContent is required");
    }

    if (!req.userId) {
      throw new AppError(401, "User ID not found in token");
    }

    const result = await bulkUserService.importUsers(
      csvContent,
      req.userId,
      baseUrl || "http://localhost:5173",
    );

    res.json(result);
  }),
);

export default router;
