import { Router, Request, Response } from "express";
import { authenticate, AuthRequest } from "@/middleware/auth";
import * as webauthnService from "@/services/webauthn-service";
import { logger } from "@/utils/logger";
import { asyncHandler } from "@/utils/errors";

const router = Router();

/**
 * POST /api/auth/webauthn/register/start
 * Start the WebAuthn registration process
 * Returns registration options to send to authenticator
 */
router.post(
  "/register/start",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Fetch user to get email and name
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      await prisma.$disconnect();
      return res.status(404).json({ error: "User not found" });
    }

    const origin = req.headers.origin || req.headers.referer || "";

    if (!origin) {
      await prisma.$disconnect();
      return res.status(400).json({ error: "Origin header required" });
    }

    const registrationOptions = await webauthnService.startRegistration({
      userId,
      userName: user.email,
      userDisplayName: `${user.firstName} ${user.lastName}`.trim(),
      origin,
    });

    await prisma.$disconnect();
    res.json(registrationOptions);
  }),
);

/**
 * POST /api/auth/webauthn/register/complete
 * Complete the WebAuthn registration process
 * Verifies and stores the credential
 */
router.post(
  "/register/complete",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { credential, deviceName } = req.body;
    const origin = req.headers.origin || req.headers.referer || "";

    if (!origin) {
      return res.status(400).json({ error: "Origin header required" });
    }

    if (!credential) {
      return res.status(400).json({ error: "Credential data required" });
    }

    const result = await webauthnService.completeRegistration({
      userId,
      credential,
      expectedChallenge: "", // Service now fetches from DB internally
      deviceName,
      origin,
    });

    res.json({
      verified: true,
      message: "Biometric credential registered successfully",
      deviceName: deviceName || "Registered Device",
    });
  }),
);

/**
 * POST /api/auth/webauthn/authenticate/start
 * Start the WebAuthn authentication process
 * Returns authentication options — email is optional for discoverable credentials
 */
router.post(
  "/authenticate/start",
  asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;

    const origin = req.headers.origin || req.headers.referer || "";

    if (!origin) {
      return res.status(400).json({ error: "Origin header required" });
    }

    let userId: string | undefined;

    // If email provided, look up user; otherwise use discoverable credential flow
    if (email) {
      const { PrismaClient } = await import("@prisma/client");
      const prisma = new PrismaClient();

      try {
        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
        if (user) {
          userId = user.id;
        }
      } finally {
        await prisma.$disconnect();
      }
    }

    const authOptions = await webauthnService.startAuthentication({
      userId: userId || "",
      origin,
    });
    res.json(authOptions);
  }),
);

/**
 * POST /api/auth/webauthn/authenticate/complete
 * Complete the WebAuthn authentication process
 * Verifies credential and returns session token
 */
router.post(
  "/authenticate/complete",
  asyncHandler(async (req: Request, res: Response) => {
    const { email, credential } = req.body;
    const origin = req.headers.origin || req.headers.referer || "";

    if (!origin) {
      return res.status(400).json({ error: "Origin header required" });
    }

    if (!credential) {
      return res.status(400).json({ error: "Credential required" });
    }

    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();

    let userId: string | undefined;

    // If email provided, look up user; otherwise let completeAuthentication derive from credential
    if (email) {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, isActive: true },
      });

      if (!user) {
        await prisma.$disconnect();
        return res.status(401).json({ error: "User not found" });
      }

      if (!user.isActive) {
        await prisma.$disconnect();
        return res.status(401).json({ error: "User account is inactive" });
      }

      userId = user.id;
    }

    try {
      const result = await webauthnService.completeAuthentication({
        userId: userId || "",
        credential,
        expectedChallenge: credential.challenge || "",
        origin,
      });

      if (!result.verified) {
        return res.status(401).json({ error: "Authentication failed" });
      }

      // Generate JWT token
      const { AuthService } = await import("@/services/auth-service");
      const authService = new AuthService();

      const fullUser = await prisma.user.findUnique({
        where: { id: result.userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
        },
      });

      if (!fullUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const jwt = await import("jsonwebtoken");
      const { config } = await import("@/config/index");

      const token = jwt.default.sign(
        {
          userId: fullUser.id,
          email: fullUser.email,
          role: fullUser.role,
        },
        config.jwtSecret,
        { expiresIn: "24h" },
      );

      res.json({
        verified: true,
        message: "Biometric authentication successful",
        token,
        user: {
          id: fullUser.id,
          email: fullUser.email,
          firstName: fullUser.firstName,
          lastName: fullUser.lastName,
          role: fullUser.role,
        },
      });
    } catch (error: any) {
      res.status(401).json({ error: error.message || "Authentication failed" });
    } finally {
      await prisma.$disconnect();
    }
  }),
);

/**
 * GET /api/auth/webauthn/credentials
 * Get all registered credentials for the authenticated user
 */
router.get(
  "/credentials",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const credentials = await webauthnService.getUserCredentials(userId);

    res.json({
      credentials,
      count: credentials.length,
    });
  }),
);

/**
 * DELETE /api/auth/webauthn/credentials/:credentialId
 * Delete a registered credential
 */
router.delete(
  "/credentials/:credentialId",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { credentialId } = req.params;

    if (!credentialId) {
      return res.status(400).json({ error: "Credential ID required" });
    }

    await webauthnService.deleteCredential(userId, credentialId);

    res.json({
      message: "Credential deleted successfully",
    });
  }),
);

/**
 * PATCH /api/auth/webauthn/credentials/:credentialId
 * Rename a registered credential
 */
router.patch(
  "/credentials/:credentialId",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { credentialId } = req.params;
    const { deviceName } = req.body;

    if (!credentialId) {
      return res.status(400).json({ error: "Credential ID required" });
    }

    if (!deviceName) {
      return res.status(400).json({ error: "Device name required" });
    }

    await webauthnService.renameCredential(userId, credentialId, deviceName);

    res.json({
      message: "Credential renamed successfully",
      deviceName,
    });
  }),
);

export default router;
