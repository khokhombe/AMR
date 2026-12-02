/**
 * BiometricLogin Component
 * Allows users to authenticate using biometric credentials (Touch ID, Face ID, etc.)
 * Supports both email-based and discoverable credential flows
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Fingerprint, AlertCircle, Loader, Info } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import * as webauthnService from "@/services/webauthn-service";
import logger from "@/utils/logger";

interface BiometricLoginProps {
  email?: string;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export default function BiometricLogin({
  email,
  onSuccess,
  onError,
}: BiometricLoginProps) {
  const navigate = useNavigate();
  const { loginWithBiometric, isLoading, error } = useAuthStore();

  const [isSupported, setIsSupported] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Check biometric support on mount
  useEffect(() => {
    const checkSupport = async () => {
      try {
        const supported = webauthnService.isWebAuthnSupported();
        setIsSupported(supported);

        if (supported) {
          const available =
            await webauthnService.isPlatformAuthenticatorAvailable();
          setIsBiometricAvailable(available);
        }
      } catch (err) {
        logger.warn("[BiometricLogin] Error checking biometric support:", err);
        setIsSupported(false);
      }
    };

    checkSupport();
  }, []);

  const handleBiometricLogin = async () => {
    try {
      setIsAuthenticating(true);
      setLocalError(null);
      setStatusMessage("Starting biometric authentication...");

      const loginEmail =
        email || localStorage.getItem("lastLoginEmail") || "";

      if (!loginEmail) {
        setLocalError("Please enter your email first, then use biometric login");
        setStatusMessage(null);
        onError?.("Email required for first biometric login");
        return;
      }

      logger.info(
        "[BiometricLogin] Starting biometric authentication",
        `for: ${loginEmail}`,
      );

      // Step 1: Start authentication (get challenge)
      setStatusMessage("Waiting for biometric verification...");
      const authOptions = await webauthnService.startBiometricAuthentication(
        loginEmail,
      );
      logger.info("[BiometricLogin] Received authentication options");

      // Step 2: Prompt user for biometric
      const credential =
        await webauthnService.authenticateWithBrowserWebAuthn(authOptions);

      if (!credential) {
        setLocalError("Authentication cancelled");
        setStatusMessage(null);
        onError?.("Authentication cancelled");
        return;
      }

      logger.info("[BiometricLogin] User provided biometric");
      setStatusMessage("Verifying credentials...");

      // Step 3: Complete authentication (verify signature)
      const result = await webauthnService.authenticateWithBiometric(
        loginEmail,
        credential,
      );

      if (result.verified) {
        logger.info("[BiometricLogin] Biometric authentication successful");
        setStatusMessage("Login successful!");

        // Save email for future biometric logins
        localStorage.setItem("lastLoginEmail", result.user.email);

        // Store token and full user info
        loginWithBiometric(result.token, result.user as any);

        onSuccess?.();
        navigate("/dashboard");
      } else {
        throw new Error("Authentication verification failed");
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Biometric authentication failed";
      logger.error("[BiometricLogin] Authentication error:", err);
      setLocalError(errorMessage);
      setStatusMessage(null);
      onError?.(errorMessage);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Don't render if biometric is not supported or available
  if (!isSupported || !isBiometricAvailable) {
    return null;
  }

  const displayError = localError || error;

  return (
    <div className="space-y-4 border-t border-gray-200 pt-4 mt-4">
      {displayError && (
        <div className="flex gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm text-red-700">{displayError}</p>
            {displayError.includes("credential") || displayError.includes("enroll") ? (
              <p className="text-xs text-red-500 mt-1">
                Try logging in with email and password, then enroll a biometric device from Settings.
              </p>
            ) : null}
          </div>
        </div>
      )}

      {statusMessage && !displayError && (
        <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-700">{statusMessage}</p>
        </div>
      )}

      <div>
        <p className="text-sm font-medium text-gray-700 mb-3">
          Or use your biometric
        </p>
        <button
          type="button"
          onClick={handleBiometricLogin}
          disabled={isAuthenticating || isLoading}
          className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-400 disabled:to-gray-400 text-white font-semibold py-3 px-4 rounded-lg transition duration-200 flex items-center justify-center gap-2 group"
        >
          {isAuthenticating || isLoading ? (
            <>
              <Loader className="w-5 h-5 animate-spin" />
              <span>Verifying biometric...</span>
            </>
          ) : (
            <>
              <Fingerprint className="w-5 h-5 group-hover:scale-110 transition-transform" />
              <span>Login with Touch ID / Face ID</span>
            </>
          )}
        </button>
        <p className="text-xs text-gray-500 mt-2 text-center">
          {email || localStorage.getItem("lastLoginEmail")
            ? "Uses your device biometric to sign in"
            : "Enter your email once, then use biometric for future logins"}
        </p>
      </div>
    </div>
  );
}
