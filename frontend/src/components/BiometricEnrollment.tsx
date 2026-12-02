/**
 * BiometricEnrollment Component
 * Allows users to enroll and manage biometric credentials
 */

import { useState, useEffect } from "react";
import {
  Fingerprint,
  Plus,
  Trash2,
  Edit2,
  AlertCircle,
  Loader,
  Check,
  X,
} from "lucide-react";
import * as webauthnService from "@/services/webauthn-service";
import logger from "@/utils/logger";

interface EnrolledDevice {
  id: string;
  deviceName: string;
  aaguid: string;
  isBackupEligible: boolean;
  isBackupState: boolean;
  isUserVerifying: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export default function BiometricEnrollment() {
  const [credentials, setCredentials] = useState<EnrolledDevice[]>([]);
  const [isSupported, setIsSupported] = useState(false);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState<string | null>(null);
  const [newDeviceName, setNewDeviceName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Check biometric support and load credentials on mount
  useEffect(() => {
    const initialize = async () => {
      try {
        const supported = webauthnService.isWebAuthnSupported();
        setIsSupported(supported);

        if (supported) {
          const available =
            await webauthnService.isPlatformAuthenticatorAvailable();
          setIsBiometricAvailable(available);

          // Load enrolled credentials
          await loadCredentials();
        }
      } catch (err) {
        logger.warn("[BiometricEnrollment] Error initializing:", err);
      } finally {
        setIsLoading(false);
      }
    };

    initialize();
  }, []);

  const loadCredentials = async () => {
    try {
      const creds = await webauthnService.getEnrolledCredentials();
      setCredentials(Array.isArray(creds) ? creds : []);
    } catch (err) {
      logger.error("[BiometricEnrollment] Error loading credentials:", err);
      // Don't fail the entire component on credential load error
      setCredentials([]);
      // Optionally show error but don't block UI
      // setError(
      //   err instanceof Error ? err.message : "Failed to load credentials",
      // );
    }
  };

  const handleEnrollBiometric = async () => {
    try {
      setIsEnrolling(true);
      setError(null);
      setSuccess(null);

      logger.info("[BiometricEnrollment] Starting enrollment process");

      // Step 1: Get registration options from backend
      const registrationOptions =
        await webauthnService.startBiometricRegistration();
      logger.info("[BiometricEnrollment] Received registration options");

      // Step 2: Register with browser WebAuthn API
      const credential =
        await webauthnService.registerBiometricCredential(registrationOptions);

      if (!credential) {
        setError("Enrollment cancelled");
        return;
      }

      logger.info("[BiometricEnrollment] User enrolled credential");

      // Step 3: Complete registration with backend
      const result = await webauthnService.completeBiometricRegistration(
        credential,
        `My ${new Date().toLocaleDateString()} Device`,
      );

      logger.info("[BiometricEnrollment] Enrollment completed successfully");

      setSuccess(`Biometric successfully registered on "${result.deviceName}"`);

      // Reload credentials list
      await loadCredentials();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Enrollment failed";
      logger.error("[BiometricEnrollment] Enrollment error:", err);
      setError(errorMessage);
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleDeleteCredential = async (credentialId: string) => {
    if (!window.confirm("Are you sure you want to remove this device?")) {
      return;
    }

    try {
      setIsDeleting(credentialId);
      setError(null);

      logger.info("[BiometricEnrollment] Deleting credential:", credentialId);

      await webauthnService.deleteEnrolledCredential(credentialId);

      logger.info("[BiometricEnrollment] Credential deleted successfully");

      setSuccess("Device removed successfully");
      await loadCredentials();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to remove device";
      logger.error("[BiometricEnrollment] Delete error:", err);
      setError(errorMessage);
    } finally {
      setIsDeleting(null);
    }
  };

  const handleRenameCredential = async (credentialId: string) => {
    if (!newDeviceName.trim()) {
      setError("Device name cannot be empty");
      return;
    }

    try {
      setIsRenaming(credentialId);
      setError(null);

      logger.info("[BiometricEnrollment] Renaming credential:", credentialId);

      await webauthnService.renameEnrolledCredential(
        credentialId,
        newDeviceName,
      );

      logger.info("[BiometricEnrollment] Credential renamed successfully");

      setSuccess("Device renamed successfully");
      setNewDeviceName("");
      await loadCredentials();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to rename device";
      logger.error("[BiometricEnrollment] Rename error:", err);
      setError(errorMessage);
    } finally {
      setIsRenaming(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader className="w-6 h-6 animate-spin text-primary-600" />
      </div>
    );
  }

  if (!isSupported) {
    return (
      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-sm text-yellow-800">
          Biometric authentication is not supported on this device or browser.
        </p>
      </div>
    );
  }

  if (!isBiometricAvailable) {
    return (
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          Biometric authentication is not available on this device. Please
          configure your device's biometric settings and try again.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Fingerprint className="w-5 h-5 text-primary-600" />
            Biometric Devices
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Manage your enrolled biometric credentials for secure login
          </p>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {success && (
        <div className="flex gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
          <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-green-700">{success}</p>
        </div>
      )}

      {/* Enroll Button */}
      <button
        onClick={handleEnrollBiometric}
        disabled={isEnrolling}
        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 disabled:from-gray-400 disabled:to-gray-400 text-white font-semibold rounded-lg transition duration-200"
      >
        {isEnrolling ? (
          <>
            <Loader className="w-5 h-5 animate-spin" />
            <span>Enrolling...</span>
          </>
        ) : (
          <>
            <Plus className="w-5 h-5" />
            <span>Add Biometric Device</span>
          </>
        )}
      </button>

      {/* Enrolled Devices List */}
      {credentials && credentials.length > 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 font-medium">
            {credentials.length} device{credentials.length !== 1 ? "s" : ""}{" "}
            enrolled
          </p>
          {credentials.map((credential) => (
            <div
              key={credential.id}
              className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <Fingerprint className="w-5 h-5 text-primary-600" />
                  {isRenaming === credential.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={newDeviceName}
                      onChange={(e) => setNewDeviceName(e.target.value)}
                      className="px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Device name"
                    />
                  ) : (
                    <div>
                      <p className="font-medium text-gray-900">
                        {credential.deviceName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {credential.isUserVerifying
                          ? "Biometric verified"
                          : "Not verified"}
                        {credential.lastUsedAt &&
                          ` • Used ${new Date(credential.lastUsedAt).toLocaleDateString()}`}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isRenaming === credential.id ? (
                  <>
                    <button
                      onClick={() => handleRenameCredential(credential.id)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      title="Save"
                    >
                      <Check className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setIsRenaming(null)}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Cancel"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setIsRenaming(credential.id);
                        setNewDeviceName(credential.deviceName);
                      }}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Rename"
                    >
                      <Edit2 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleDeleteCredential(credential.id)}
                      disabled={isDeleting === credential.id}
                      className="p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg transition-colors"
                      title="Remove"
                    >
                      {isDeleting === credential.id ? (
                        <Loader className="w-5 h-5 animate-spin" />
                      ) : (
                        <Trash2 className="w-5 h-5" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 text-center border border-dashed border-gray-300 rounded-lg">
          <Fingerprint className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600">No biometric devices enrolled yet.</p>
          <p className="text-sm text-gray-500 mt-1">
            Enroll your first device to enable biometric login.
          </p>
        </div>
      )}
    </div>
  );
}
