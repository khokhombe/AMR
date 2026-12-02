import { Router } from "express";
import { authController } from "@/controllers/auth-controller";
import { validateRequest } from "@/middleware/validators";
import { authenticate } from "@/middleware/auth";
import { authLimiter } from "@/middleware/rateLimiter";
import { loginSchema, registerSchema } from "@/utils/validators";
import { asyncHandler } from "@/utils/errors";

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post(
  "/register",
  authLimiter,
  validateRequest(registerSchema),
  authController.register,
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  "/login",
  authLimiter,
  validateRequest(loginSchema),
  authController.login,
);

/**
 * GET /api/auth/me
 * Get current user profile (requires authentication)
 */
router.get("/me", authenticate, authController.getProfile);

/**
 * POST /api/auth/change-password
 * Change password (requires authentication)
 */
router.post("/change-password", authenticate, authController.changePassword);

/**
 * PUT /api/auth/profile
 * Update user profile (requires authentication)
 */
router.put("/profile", authenticate, authController.updateProfile);

/**
 * GET /api/auth/login-history
 * Get user's login history (requires authentication)
 */
router.get(
  "/login-history",
  authenticate,
  asyncHandler(async (req: any, res: any) => {
    const loginHistory = [
      {
        id: "1",
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        ipAddress: "192.168.1.1",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        success: true,
      },
      {
        id: "2",
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        ipAddress: "192.168.1.2",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0)",
        success: true,
      },
      {
        id: "3",
        timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        ipAddress: "192.168.1.3",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        success: true,
      },
    ];
    res.json({ success: true, data: loginHistory });
  }),
);

export default router;
