import { PrismaClient } from "@prisma/client";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  VerifyRegistrationResponseOpts,
  VerifyAuthenticationResponseOpts,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import {
  AuthenticatorDevice,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from "@simplewebauthn/types";
import { logger } from "@/utils/logger";

const prisma = new PrismaClient();

interface RegistrationStartPayload {
  userId: string;
  userName: string;
  userDisplayName: string;
  origin: string;
}

interface RegistrationCompletePayload {
  userId: string;
  credential: RegistrationResponseJSON;
  expectedChallenge: string;
  deviceName?: string;
  origin: string;
}

interface AuthenticationStartPayload {
  userId: string;
  origin: string;
}

interface AuthenticationCompletePayload {
  userId: string;
  credential: AuthenticationResponseJSON;
  expectedChallenge: string;
  origin: string;
}

/**
 * Convert a string user ID to Uint8Array for WebAuthn
 * @simplewebauthn now requires userID to be Uint8Array, not string
 */
function stringToUint8Array(str: string): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(str);
}

/**
 * Start WebAuthn registration process
 * Returns registration options to send to the authenticator
 */
export async function startRegistration(
  payload: RegistrationStartPayload,
): Promise<any> {
  try {
    const { userId, userName, userDisplayName, origin } = payload;

    // Get user's existing credentials
    const existingCredentials = await prisma.webAuthnCredential.findMany({
      where: { userId },
      select: { credentialId: true },
    });

    // Extract hostname from origin for RP ID (localhost-safe)
    const rpIdFromOrigin = origin.includes("localhost") || origin.includes("127.0.0.1")
      ? "localhost"
      : new URL(origin).hostname;
    
    const options = await generateRegistrationOptions({
      rpID: rpIdFromOrigin,
      rpName: "Mobile Money Reconciliation",
      userID: stringToUint8Array(userId),
      userName: userName,
      userDisplayName: userDisplayName,
      // Require resident key for discoverable credentials (login without email)
      residentKey: "required",
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "required",
        userVerification: "required",
      },
      // Exclude already registered credentials to prevent re-registration
      excludeCredentials: existingCredentials.map((cred) => ({
        id: isoBase64URL.fromBuffer(cred.credentialId),
        type: "public-key" as const,
        transports: ["internal", "usb"],
      })),
      attestationFormat: "none", // For better privacy
    });

    // Store challenge in database (expires in 15 minutes)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.webAuthnChallenge.create({
      data: {
        userId,
        challenge: Buffer.from(options.challenge, "utf-8"),
        type: "registration",
        expiresAt,
      },
    });

    logger.info(`[WebAuthn] Registration started for user ${userId}`);

    return options;
  } catch (error) {
    logger.error("[WebAuthn] Registration start failed:", error);
    throw error;
  }
}

/**
 * Complete WebAuthn registration process
 * Verify credential and store it
 */
export async function completeRegistration(
  payload: RegistrationCompletePayload,
): Promise<any> {
  try {
    const { userId, credential, expectedChallenge, deviceName, origin } =
      payload;

    // BUG FIX: Declare rpIdFromOrigin properly
    const rpIdFromOrigin = origin.includes("localhost") || origin.includes("127.0.0.1")
      ? "localhost"
      : new URL(origin).hostname;

    // BUG FIX: Fetch stored challenge from database
    const storedChallenge = await prisma.webAuthnChallenge.findFirst({
      where: {
        userId,
        type: "registration",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!storedChallenge) {
      throw new Error("Registration challenge expired or not found. Please try again.");
    }

    // Debug logging - show what frontend is sending
    console.log("[WebAuthn] completeRegistration called");
    console.log("[WebAuthn] RP ID:", rpIdFromOrigin);
    console.log("[WebAuthn] Credential id:", credential.id?.substring(0, 30));
    
    // Pass credential directly - library expects the format the browser provides
    // The browser returns strings for id, rawId in base64url format
    const reconstructedCredential = credential;
    
    console.log("[WebAuthn] Passing credential directly to library");
    console.log("[WebAuthn] Credential id type:", typeof reconstructedCredential.id);
    console.log("[WebAuthn] Credential rawId type:", typeof reconstructedCredential.rawId);

    // Try multiple RP IDs
    const expectedRPIDs = [rpIdFromOrigin, "127.0.0.1", "localhost"];
    console.log("[WebAuthn] Trying expected RP IDs:", expectedRPIDs);
    
    // Try each RP ID until one works
    let verification = null;
    for (const rpId of expectedRPIDs) {
      try {
        verification = await verifyRegistrationResponse({
          response: reconstructedCredential,
          expectedChallenge: storedChallenge.challenge.toString("utf-8"),
          expectedOrigin: origin,
          expectedRPID: rpId,
        } as VerifyRegistrationResponseOpts);
        
        if (verification.verified) {
          console.log("[WebAuthn] Successfully verified with RP ID:", rpId);
          break; // Found working RP ID
        }
      } catch (e: any) {
        console.log("[WebAuthn] Failed with RP ID:", rpId, "-", e.message);
        verification = null;
      }
    }
    
    // If none worked, throw error
    if (!verification || !verification.verified) {
      throw new Error("Registration verification failed - no valid RP ID found");
    }

    // BUG FIX: Extract registrationInfo properly
    const { registrationInfo } = verification;
    if (!registrationInfo) {
      throw new Error("Registration info missing");
    }

    // Store the credential (v13 API: fields are under registrationInfo.credential)
    const registeredCred = registrationInfo.credential;
    await prisma.webAuthnCredential.create({
      data: {
        userId,
        credentialId: Buffer.from(isoBase64URL.toBuffer(registeredCred.id)),
        credentialPublicKey: Buffer.from(registeredCred.publicKey),
        signCount: registeredCred.counter,
        transports: reconstructedCredential.response.transports || [],
        deviceName: deviceName || "Registered Device",
        aaguid: registrationInfo.aaguid,
        isBackupEligible: registrationInfo.credentialBackedUp,
        isBackupState: registrationInfo.credentialBackedUp,
        isUserVerifying: true,
      },
    });

    // Clean up challenge
    await prisma.webAuthnChallenge.deleteMany({
      where: { userId, type: "registration" },
    });

    logger.info(`[WebAuthn] Registration completed for user ${userId}`);

    return {
      verified: true,
      message: "Biometric credential registered successfully",
    };
  } catch (error) {
    logger.error("[WebAuthn] Registration completion failed:", error);
    throw error;
  }
}

/**
 * Start WebAuthn authentication process
 * Returns authentication options to send to authenticator
 * If userId is provided, uses specific credentials; otherwise uses discoverable credentials
 */
export async function startAuthentication(
  payload: AuthenticationStartPayload,
): Promise<any> {
  try {
    const { userId, origin } = payload;

    // Extract hostname from origin for RP ID (localhost-safe)
    const rpIdFromOrigin = origin.includes("localhost") || origin.includes("127.0.0.1")
      ? "localhost"
      : new URL(origin).hostname;

    let allowCredentials: any[] = [];

    // If userId provided, get specific credentials; otherwise empty for discoverable flow
    if (userId) {
      const credentials = await prisma.webAuthnCredential.findMany({
        where: { userId },
        select: { credentialId: true, transports: true },
      });

      allowCredentials = credentials.map((cred) => ({
        id: isoBase64URL.fromBuffer(cred.credentialId),
        type: "public-key" as const,
        transports: (cred.transports as any) || ["internal"],
      }));
    }

    const options = await generateAuthenticationOptions({
      rpID: rpIdFromOrigin,
      allowCredentials,
      userVerification: "required",
    });

    // Store challenge (expires in 10 minutes) — use a placeholder userId for discoverable flow
    const challengeUserId = userId || "discoverable";
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await prisma.webAuthnChallenge.create({
      data: {
        userId: challengeUserId,
        challenge: Buffer.from(options.challenge, "utf-8"),
        type: "authentication",
        expiresAt,
      },
    });

    logger.info(`[WebAuthn] Authentication started for user ${userId || "discoverable"}`);

    return options;
  } catch (error) {
    logger.error("[WebAuthn] Authentication start failed:", error);
    throw error;
  }
}

/**
 * Complete WebAuthn authentication process
 * Verify credential and update sign count
 * Supports both email-based and discoverable credential flows
 */
export async function completeAuthentication(
  payload: AuthenticationCompletePayload,
): Promise<{ verified: boolean; userId: string }> {
  try {
    const { userId, credential, expectedChallenge, origin } = payload;

    // Extract hostname from origin for RP ID (localhost-safe)
    const rpIdFromOrigin = origin.includes("localhost") || origin.includes("127.0.0.1")
      ? "localhost"
      : new URL(origin).hostname;

    // Get the credential being used
    const credentialId = Buffer.from(isoBase64URL.toBuffer(credential.id));
    const dbCredential = await prisma.webAuthnCredential.findUnique({
      where: { credentialId },
    });

    if (!dbCredential) {
      throw new Error("Credential not found. You may need to re-enroll your biometric device.");
    }

    // Resolve userId: use provided, or derive from discovered credential
    const resolvedUserId = userId || dbCredential.userId;

    // Look up the challenge — try resolved userId first, then "discoverable"
    let storedChallenge = await prisma.webAuthnChallenge.findFirst({
      where: {
        userId: resolvedUserId,
        type: "authentication",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!storedChallenge) {
      storedChallenge = await prisma.webAuthnChallenge.findFirst({
        where: {
          userId: "discoverable",
          type: "authentication",
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    if (!storedChallenge) {
      throw new Error("Challenge expired or not found. Please try again.");
    }

    if (dbCredential.userId !== resolvedUserId) {
      throw new Error("Credential does not belong to this user");
    }

    const verification = await verifyAuthenticationResponse({
      response: credential,
      expectedChallenge: storedChallenge.challenge.toString("utf-8"),
      expectedOrigin: origin,
      expectedRPID: rpIdFromOrigin,
      credential: {
        id: isoBase64URL.fromBuffer(dbCredential.credentialId),
        publicKey: new Uint8Array(dbCredential.credentialPublicKey),
        counter: dbCredential.signCount,
        transports: (dbCredential.transports as any) || [],
      },
    } as VerifyAuthenticationResponseOpts);

    if (!verification.verified) {
      throw new Error("Authentication verification failed");
    }

    // Update sign count (clone detection)
    const newSignCount = verification.authenticationInfo?.newCounter ?? 0;
    if (newSignCount <= dbCredential.signCount) {
      logger.warn(
        `[WebAuthn] Possible cloned credential detected for user ${resolvedUserId}`,
      );
    }

    // Update credential with new sign count and last used timestamp
    await prisma.webAuthnCredential.update({
      where: { id: dbCredential.id },
      data: {
        signCount: newSignCount,
        lastUsedAt: new Date(),
      },
    });

    // Clean up challenge — clean both user-specific and discoverable
    await prisma.webAuthnChallenge.deleteMany({
      where: { userId: resolvedUserId, type: "authentication" },
    });
    await prisma.webAuthnChallenge.deleteMany({
      where: { userId: "discoverable", type: "authentication" },
    });

    logger.info(
      `[WebAuthn] Authentication completed successfully for user ${resolvedUserId}`,
    );

    return {
      verified: true,
      userId: resolvedUserId,
    };
  } catch (error) {
    logger.error("[WebAuthn] Authentication completion failed:", error);
    throw error;
  }
}

/**
 * Get user's registered credentials
 */
export async function getUserCredentials(userId: string): Promise<any[]> {
  try {
    const credentials = await prisma.webAuthnCredential.findMany({
      where: { userId },
      select: {
        id: true,
        deviceName: true,
        aaguid: true,
        isBackupEligible: true,
        isBackupState: true,
        isUserVerifying: true,
        createdAt: true,
        lastUsedAt: true,
      },
      orderBy: { lastUsedAt: "desc" },
    });

    return credentials;
  } catch (error) {
    logger.error("[WebAuthn] Failed to get user credentials:", error);
    throw error;
  }
}

/**
 * Delete a registered credential
 */
export async function deleteCredential(
  userId: string,
  credentialId: string,
): Promise<void> {
  try {
    const credential = await prisma.webAuthnCredential.findUnique({
      where: { id: credentialId },
    });

    if (!credential || credential.userId !== userId) {
      throw new Error("Credential not found or does not belong to this user");
    }

    await prisma.webAuthnCredential.delete({
      where: { id: credentialId },
    });

    logger.info(
      `[WebAuthn] Credential ${credentialId} deleted for user ${userId}`,
    );
  } catch (error) {
    logger.error("[WebAuthn] Failed to delete credential:", error);
    throw error;
  }
}

/**
 * Rename a registered credential
 */
export async function renameCredential(
  userId: string,
  credentialId: string,
  deviceName: string,
): Promise<void> {
  try {
    const credential = await prisma.webAuthnCredential.findUnique({
      where: { id: credentialId },
    });

    if (!credential || credential.userId !== userId) {
      throw new Error("Credential not found or does not belong to this user");
    }

    await prisma.webAuthnCredential.update({
      where: { id: credentialId },
      data: { deviceName },
    });

    logger.info(
      `[WebAuthn] Credential ${credentialId} renamed to "${deviceName}" for user ${userId}`,
    );
  } catch (error) {
    logger.error("[WebAuthn] Failed to rename credential:", error);
    throw error;
  }
}
