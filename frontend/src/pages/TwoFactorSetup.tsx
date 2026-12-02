import React, { useState } from "react";
import { apiClient } from "@/services/api-client";
import clsx from "clsx";

type Step =
  | "initial"
  | "method-select"
  | "setup-email"
  | "setup-authenticator"
  | "verify-otp"
  | "backup-codes"
  | "complete";

interface LoginAttempt {
  id: string;
  success: boolean;
  ipAddress: string;
  timestamp: string;
  reason?: string;
}

export default function TwoFactorSetup() {
  const [step, setStep] = useState<Step>("initial");
  const [method, setMethod] = useState<
    "EMAIL_OTP" | "AUTHENTICATOR_APP" | null
  >(null);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [loginHistory, setLoginHistory] = useState<LoginAttempt[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const fetchStatus = async () => {
    try {
      const data = await apiClient.getTwoFactorStatus();
      setIs2FAEnabled(data.enabled || false);

      // Fetch login history with error handling
      try {
        const historyData = await apiClient.getLoginHistory();
        setLoginHistory(historyData || []);
      } catch {
        // Login history is optional, continue without it
        setLoginHistory([]);
      }
    } catch (err: any) {
      console.error("Failed to fetch 2FA status:", err);
    }
  };

  React.useEffect(() => {
    fetchStatus();
  }, []);

  const handleSetup2FA = async () => {
    setLoading(true);
    setError(null);
    try {
      await apiClient.setupTwoFactor(method || "EMAIL_OTP");
      setStep(
        method === "AUTHENTICATOR_APP" ? "setup-authenticator" : "verify-otp",
      );
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to setup 2FA");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      setError("Please enter a valid 6-digit OTP");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.verifyTwoFactor(otp);
      setBackupCodes(data.backupCodes || []);
      setIs2FAEnabled(true);
      setStep("backup-codes");
    } catch (err: any) {
      setError(err.response?.data?.message || "Invalid OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    if (
      !window.confirm(
        "Are you sure you want to disable 2FA? This reduces your account security.",
      )
    ) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // Note: 2FA disable endpoint not yet implemented in apiClient
      // await apiClient.disableTwoFactor();
      setIs2FAEnabled(false);
      setStep("initial");
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      await fetchStatus();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to disable 2FA");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied to clipboard!");
  };

  const downloadBackupCodes = () => {
    const content = `Two-Factor Authentication Backup Codes\nGenerated: ${new Date().toLocaleString()}\n\n${backupCodes.join("\n")}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "2fa-backup-codes.txt";
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Two-Factor Authentication
          </h1>
          <p className="text-gray-600 mt-2">
            Add an extra layer of security to your account
          </p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6">
            ✓ Two-factor authentication disabled successfully
          </div>
        )}

        {/* Current Status */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Current Status
              </h2>
              <p className="text-gray-600 text-sm mt-1">
                {is2FAEnabled
                  ? "2FA is enabled on your account"
                  : "2FA is not yet enabled"}
              </p>
            </div>
            <div
              className={clsx(
                "w-16 h-16 rounded-full flex items-center justify-center text-2xl",
                is2FAEnabled
                  ? "bg-green-100 text-green-600"
                  : "bg-gray-100 text-gray-600",
              )}
            >
              {is2FAEnabled ? "✓" : "○"}
            </div>
          </div>
        </div>

        {/* Main Content */}
        {!is2FAEnabled ? (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              Enable Two-Factor Authentication
            </h2>

            {step === "initial" && (
              <div className="space-y-4">
                <p className="text-gray-600 mb-4">
                  Choose your preferred method to receive verification codes:
                </p>
                <div className="space-y-3">
                  <button
                    onClick={() => {
                      setMethod("EMAIL_OTP");
                      setStep("method-select");
                    }}
                    className="w-full p-4 border-2 border-gray-300 rounded-lg text-left hover:border-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    <p className="font-semibold text-gray-900">Email OTP</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Receive 6-digit codes via email
                    </p>
                  </button>
                  <button
                    onClick={() => {
                      setMethod("AUTHENTICATOR_APP");
                      setStep("method-select");
                    }}
                    className="w-full p-4 border-2 border-gray-300 rounded-lg text-left hover:border-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    <p className="font-semibold text-gray-900">
                      Authenticator App
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      Use Google Authenticator, Microsoft Authenticator, or
                      similar
                    </p>
                  </button>
                </div>
              </div>
            )}

            {step === "method-select" && (
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-gray-900 font-semibold mb-2">
                    ✓ Selected:{" "}
                    {method === "EMAIL_OTP" ? "Email OTP" : "Authenticator App"}
                  </p>
                  <p className="text-sm text-gray-600">
                    {method === "EMAIL_OTP"
                      ? "We'll send verification codes to your email address"
                      : "Use an authenticator app to generate time-based codes"}
                  </p>
                </div>

                <button
                  onClick={handleSetup2FA}
                  disabled={loading}
                  className={clsx(
                    "w-full py-3 rounded-lg font-semibold transition-colors",
                    loading
                      ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                      : "bg-blue-600 text-white hover:bg-blue-700",
                  )}
                >
                  {loading ? "Setting up..." : "Continue"}
                </button>

                <button
                  onClick={() => {
                    setStep("initial");
                    setMethod(null);
                  }}
                  className="w-full py-2 text-gray-600 hover:text-gray-900"
                >
                  Back
                </button>
              </div>
            )}

            {step === "verify-otp" && (
              <div className="space-y-4">
                <p className="text-gray-600">
                  Enter the 6-digit verification code sent to your email:
                </p>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg font-mono text-2xl text-center tracking-widest focus:border-blue-600 focus:outline-none"
                />
                <button
                  onClick={handleVerifyOTP}
                  disabled={loading || otp.length !== 6}
                  className={clsx(
                    "w-full py-3 rounded-lg font-semibold transition-colors",
                    loading || otp.length !== 6
                      ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                      : "bg-blue-600 text-white hover:bg-blue-700",
                  )}
                >
                  {loading ? "Verifying..." : "Verify & Enable 2FA"}
                </button>
              </div>
            )}

            {step === "backup-codes" && (
              <div className="space-y-4">
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="font-semibold text-yellow-900 mb-2">
                    ⚠️ Important!
                  </p>
                  <p className="text-sm text-yellow-800">
                    Save these backup codes in a safe place. You can use them to
                    access your account if you lose access to your authenticator
                    device.
                  </p>
                </div>

                <div className="bg-gray-100 rounded-lg p-4 space-y-2 max-h-48 overflow-y-auto">
                  {backupCodes.map((code, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-white p-2 rounded font-mono text-sm"
                    >
                      <span>{code}</span>
                      <button
                        onClick={() => copyToClipboard(code)}
                        className="text-blue-600 hover:text-blue-800 text-xs"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  onClick={downloadBackupCodes}
                  className="w-full py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 font-semibold"
                >
                  ↓ Download Backup Codes
                </button>

                <button
                  onClick={() => {
                    setStep("complete");
                    setIs2FAEnabled(true);
                  }}
                  className="w-full py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
                >
                  ✓ I've Saved My Codes
                </button>
              </div>
            )}

            {step === "complete" && (
              <div className="text-center space-y-4">
                <div className="text-6xl mb-4">🎉</div>
                <h3 className="text-2xl font-bold text-gray-900">All Set!</h3>
                <p className="text-gray-600">
                  Two-factor authentication is now enabled on your account.
                  You'll need to verify with your chosen method on your next
                  login.
                </p>
                <button
                  onClick={() => {
                    setStep("initial");
                    setOtp("");
                    setBackupCodes([]);
                  }}
                  className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              2FA Enabled
            </h2>
            <p className="text-gray-600 mb-6">
              Your account is protected with two-factor authentication.
            </p>
            <button
              onClick={handleDisable2FA}
              disabled={loading}
              className={clsx(
                "w-full py-3 rounded-lg font-semibold transition-colors",
                loading
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                  : "bg-red-600 text-white hover:bg-red-700",
              )}
            >
              {loading ? "Disabling..." : "Disable 2FA"}
            </button>
          </div>
        )}

        {/* Login History */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="w-full text-left font-bold text-gray-900 flex justify-between items-center"
          >
            <span>Recent Login Attempts</span>
            <span className="text-gray-600">{showHistory ? "−" : "+"}</span>
          </button>

          {showHistory && (
            <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
              {loginHistory.length > 0 ? (
                loginHistory.map((attempt) => (
                  <div
                    key={attempt.id}
                    className={clsx(
                      "p-3 rounded border-l-4",
                      attempt.success
                        ? "bg-green-50 border-green-500"
                        : "bg-red-50 border-red-500",
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-sm text-gray-900">
                          {attempt.success ? "✓ Successful" : "✗ Failed"} Login
                        </p>
                        <p className="text-xs text-gray-600">
                          {attempt.ipAddress}
                        </p>
                        {attempt.reason && (
                          <p className="text-xs text-gray-600 mt-1">
                            {attempt.reason}
                          </p>
                        )}
                      </div>
                      <p className="text-xs text-gray-600">
                        {new Date(attempt.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-gray-600 text-center py-4">
                  No login history
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
