/**
 * Frontend WebAuthn Service
 * Handles biometric authentication for the MMR platform
 * Wraps browser WebAuthn API and communicates with backend
 */

import { apiClient } from "./api-client";
import logger from "../utils/logger";

/**
 * Registration Options Response from Backend
 */
export interface RegistrationOptions {
  challenge: string;
  rp: {
    name: string;
    id: string;
  };
  user: {
    id: string;
    name: string;
    displayName: string;
  };
  pubKeyCredParams: Array<{
    alg: number;
    type: "public-key";
  }>;
  timeout: number;
  attestation: "none" | "indirect" | "direct" | "enterprise";
  authenticatorSelection: {
    authenticatorAttachment: "platform" | "cross-platform";
    residentKey: "discouraged" | "preferred" | "required";
    userVerification: "discouraged" | "preferred" | "required";
  };
  extensions?: {
    hmacSecretRequest?: boolean;
  };
}

/**
 * Authentication Options Response from Backend
 */
export interface AuthenticationOptions {
  challenge: string;
  timeout: number;
  rpId: string;
  allowCredentials: Array<{
    type: "public-key";
    id: string;
    transports?: ("internal" | "external" | "usb" | "nfc" | "ble" | "hybrid")[];
  }>;
  userVerification: "discouraged" | "preferred" | "required";
}

/**
 * Credential from Browser WebAuthn API
 */
export interface WebAuthnCredential {
  id: string;
  rawId: ArrayBuffer;
  response: {
    clientDataJSON: ArrayBuffer;
    attestationObject?: ArrayBuffer;
    authenticatorData?: ArrayBuffer;
    signature?: ArrayBuffer;
    userHandle?: ArrayBuffer;
  };
  type: "public-key";
}

/**
 * Enrolled Credential Information
 */
export interface EnrolledCredential {
  id: string;
  deviceName: string;
  aaguid: string;
  isBackupEligible: boolean;
  isBackupState: boolean;
  isUserVerifying: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/**
 * Convert ArrayBuffer to Base64URL String (URL-safe, no padding)
 */
function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  // Convert to base64url: replace + with -, / with _, remove padding
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Convert ArrayBuffer to Base64String (standard)
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

/**
 * Convert Base64String to ArrayBuffer
 * Handles both standard base64 and base64url (URL-safe) encoding
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  let normalized = base64.replace(/-/g, "+").replace(/_/g, "/");
  while (normalized.length % 4) {
    normalized += "=";
  }
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Start Biometric Registration
 * Initiates the process of enrolling a new biometric credential
 */
export async function startBiometricRegistration(): Promise<RegistrationOptions> {
  try {
    logger.info("[WebAuthn Service] Starting biometric registration");

    const response = await apiClient.post(
      "/auth/webauthn/register/start",
      {},
    );

    logger.info("[WebAuthn Service] Raw response received", { 
      type: typeof response, 
      keys: response ? Object.keys(response) : 'undefined',
      hasData: !!response?.data,
      dataKeys: response?.data ? Object.keys(response.data) : 'none'
    });

    // Handle nested response structure (axios wraps the actual data in .data)
    const actualData = response?.data || response;
    
    if (!actualData || !actualData.challenge) {
      logger.error("[WebAuthn Service] Invalid response structure", { 
        response: JSON.stringify(response).substring(0, 200) 
      });
      throw new Error("Invalid registration options received");
    }

    logger.info("[WebAuthn Service] Received registration options", { hasChallenge: !!actualData.challenge });

    return actualData as RegistrationOptions;
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to start registration:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to start registration",
    );
  }
}

/**
 * Complete Biometric Registration
 * Verifies the credential from authenticator and stores it
 */
export async function completeBiometricRegistration(
  credential: WebAuthnCredential,
  deviceName?: string,
): Promise<{ verified: boolean; message: string; deviceName: string }> {
  try {
    logger.info("[WebAuthn Service] Completing biometric registration");

    // Prepare credential for transmission (use base64url for ID)
    const credentialForBackend = {
      id: arrayBufferToBase64Url(credential.rawId),
      rawId: arrayBufferToBase64Url(credential.rawId),
      response: {
        clientDataJSON: arrayBufferToBase64Url(credential.response.clientDataJSON),
        attestationObject: credential.response.attestationObject
          ? arrayBufferToBase64Url(credential.response.attestationObject)
          : undefined,
      },
      type: credential.type,
    };

    const response = await apiClient.post("/auth/webauthn/register/complete", {
      credential: credentialForBackend,
      deviceName: deviceName || "My Device",
    });

    return response.data;
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to complete registration:", error);
    throw new Error(
      error instanceof Error
        ? error.message
        : "Failed to complete registration",
    );
  }
}

/**
 * Register Biometric Credential with Browser
 * Calls the browser's WebAuthn API to create a credential
 */
export async function registerBiometricCredential(
  options: RegistrationOptions,
): Promise<WebAuthnCredential | null> {
  try {
    // Check if WebAuthn is supported
    if (!window.PublicKeyCredential) {
      throw new Error("WebAuthn not supported on this device or browser");
    }

    if (!options?.challenge) {
      throw new Error("Invalid registration options: missing challenge");
    }

    // Convert challenge from Base64 to ArrayBuffer
    const challenge = base64ToArrayBuffer(options.challenge);

    // Build PublicKeyCredentialCreationOptions for browser
    const creationOptions: PublicKeyCredentialCreationOptions = {
      challenge,
      rp: options.rp,
      user: {
        id: new TextEncoder().encode(options.user.id),
        name: options.user.name,
        displayName: options.user.displayName,
      },
      pubKeyCredParams: options.pubKeyCredParams,
      timeout: options.timeout,
      attestation: options.attestation,
      authenticatorSelection: options.authenticatorSelection,
    };

    logger.info("[WebAuthn Service] Calling navigator.credentials.create()");

    // Call browser WebAuthn API
    const credentialResponse = await navigator.credentials.create({
      publicKey: creationOptions,
    });

    if (!credentialResponse || credentialResponse.type !== "public-key") {
      logger.warn(
        "[WebAuthn Service] User cancelled registration or no credential returned",
      );
      return null;
    }

    logger.info("[WebAuthn Service] Credential created successfully");

    return credentialResponse as WebAuthnCredential;
  } catch (error) {
    logger.error("[WebAuthn Service] Browser registration failed:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to register credential",
    );
  }
}

/**
 * Start Biometric Authentication
 * Initiates the process of authenticating with biometrics
 */
export async function startBiometricAuthentication(
  email?: string,
): Promise<AuthenticationOptions> {
  try {
    logger.info("[WebAuthn Service] Starting biometric authentication", email ? `for ${email}` : "(discoverable)");

    const axiosResponse = await apiClient.post<AuthenticationOptions>(
      "/auth/webauthn/authenticate/start",
      { email: email || undefined },
    );

    // apiClient.post() returns raw AxiosResponse — unwrap .data
    return (axiosResponse as any)?.data ?? axiosResponse;
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to start authentication:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to start authentication",
    );
  }
}

/**
 * Authenticate with Biometric Credential
 * Uses biometric to sign in the user
 */
export async function authenticateWithBiometric(
  email: string,
  credential: WebAuthnCredential,
): Promise<{
  verified: boolean;
  message: string;
  token: string;
  user: { id: string; email: string; firstName: string; lastName: string; role: string };
}> {
  try {
    logger.info("[WebAuthn Service] Completing biometric authentication");

    // Prepare credential for transmission (use base64url for ID)
    const credentialForBackend = {
      id: arrayBufferToBase64Url(credential.rawId),
      rawId: arrayBufferToBase64Url(credential.rawId),
      response: {
        clientDataJSON: arrayBufferToBase64Url(credential.response.clientDataJSON),
        authenticatorData: credential.response.authenticatorData
          ? arrayBufferToBase64Url(credential.response.authenticatorData)
          : undefined,
        signature: credential.response.signature
          ? arrayBufferToBase64Url(credential.response.signature)
          : undefined,
        userHandle: credential.response.userHandle
          ? arrayBufferToBase64Url(credential.response.userHandle)
          : undefined,
      },
      type: credential.type,
    };

    const response = await apiClient.post(
      "/auth/webauthn/authenticate/complete",
      {
        email: email || undefined,
        credential: credentialForBackend,
      },
    );

    return response.data;
  } catch (error) {
    logger.error(
      "[WebAuthn Service] Failed to complete authentication:",
      error,
    );
    throw new Error(
      error instanceof Error ? error.message : "Failed to authenticate",
    );
  }
}

/**
 * Authenticate with Browser WebAuthn
 * Calls the browser's WebAuthn API to sign a challenge
 */
export async function authenticateWithBrowserWebAuthn(
  options: AuthenticationOptions,
): Promise<WebAuthnCredential | null> {
  try {
    // Check if WebAuthn is supported
    if (!window.PublicKeyCredential) {
      throw new Error("WebAuthn not supported on this device or browser");
    }

    // Convert challenge from Base64 to ArrayBuffer
    const challenge = base64ToArrayBuffer(options.challenge);

    // Build PublicKeyCredentialRequestOptions for browser
    const requestOptions: PublicKeyCredentialRequestOptions = {
      challenge,
      timeout: options.timeout,
      rpId: options.rpId,
      allowCredentials: (options.allowCredentials || []).map((cred) => ({
        type: cred.type,
        id: base64ToArrayBuffer(cred.id),
        transports: cred.transports as AuthenticatorTransport[] | undefined,
      })),
      userVerification: options.userVerification,
    };

    logger.info("[WebAuthn Service] Calling navigator.credentials.get()");

    // Call browser WebAuthn API
    const credentialResponse = await navigator.credentials.get({
      publicKey: requestOptions,
    });

    if (!credentialResponse || credentialResponse.type !== "public-key") {
      logger.warn(
        "[WebAuthn Service] User cancelled authentication or no credential returned",
      );
      return null;
    }

    logger.info(
      "[WebAuthn Service] Authentication credential obtained successfully",
    );

    return credentialResponse as WebAuthnCredential;
  } catch (error) {
    logger.error("[WebAuthn Service] Browser authentication failed:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to authenticate",
    );
  }
}

/**
 * Get User's Enrolled Credentials
 * Fetches list of all biometric devices enrolled by user
 */
export async function getEnrolledCredentials(): Promise<EnrolledCredential[]> {
  try {
    logger.info("[WebAuthn Service] Fetching enrolled credentials");

    const axiosResponse = await apiClient.get<{ credentials: EnrolledCredential[] }>(
      "/auth/webauthn/credentials",
    );

    // apiClient.get() returns raw AxiosResponse — unwrap .data
    const payload = (axiosResponse as any)?.data ?? axiosResponse;

    if (Array.isArray(payload)) {
      return payload;
    }

    return (payload as { credentials: EnrolledCredential[] })?.credentials || [];
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to fetch credentials:", error);
    // Return empty array on error instead of throwing
    return [];
  }
}

/**
 * Delete Enrolled Credential
 * Revokes a biometric credential
 */
export async function deleteEnrolledCredential(
  credentialId: string,
): Promise<void> {
  try {
    logger.info("[WebAuthn Service] Deleting credential:", credentialId);

    await apiClient.delete(`/auth/webauthn/credentials/${credentialId}`);
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to delete credential:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to delete credential",
    );
  }
}

/**
 * Rename Enrolled Credential
 * Updates the friendly name of a biometric device
 */
export async function renameEnrolledCredential(
  credentialId: string,
  deviceName: string,
): Promise<void> {
  try {
    logger.info("[WebAuthn Service] Renaming credential:", credentialId);

    await apiClient.patch(`/auth/webauthn/credentials/${credentialId}`, {
      deviceName,
    });
  } catch (error) {
    logger.error("[WebAuthn Service] Failed to rename credential:", error);
    throw new Error(
      error instanceof Error ? error.message : "Failed to rename credential",
    );
  }
}

/**
 * Check if Device Supports WebAuthn
 * Determines if biometric authentication is available
 */
export function isWebAuthnSupported(): boolean {
  // Check for WebAuthn API availability
  const hasWebAuthn =
    window.PublicKeyCredential !== undefined &&
    navigator.credentials !== undefined;

  return hasWebAuthn;
}

/**
 * Check if Platform Authenticator Available
 * Determines if device has biometric (Touch ID, Face ID, Windows Hello)
 */
export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    return false;
  }

  try {
    // Check if platform authenticator is available
    const isAvailable =
      await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return isAvailable;
  } catch (error) {
    logger.warn(
      "[WebAuthn Service] Error checking platform authenticator availability:",
      error,
    );
    return false;
  }
}

/**
 * Check if Conditional UI Available
 * Determines if autofill/conditional UI is supported (for cross-platform flow)
 */
export async function isConditionalUIAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    return false;
  }

  try {
    // Check if conditional UI is available
    const isAvailable =
      await PublicKeyCredential.isConditionalMediationAvailable?.();
    return isAvailable ?? false;
  } catch (error) {
    logger.warn(
      "[WebAuthn Service] Error checking conditional UI availability:",
      error,
    );
    return false;
  }
}
