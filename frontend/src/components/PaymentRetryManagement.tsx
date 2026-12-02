/**
 * Payment Retry Management Component
 * Shows retry status, history, and allows manual recovery
 */

import React, { useState } from "react";
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Clock,
  Trash2,
  Settings,
  Activity,
  Download,
  Eye,
  RotateCcw,
} from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { formatDate, formatCurrency } from "@/utils/formatting";
import { apiClient } from "@/services/api-client";
import { Toast } from "@/components/ui/Toast";

interface Payment {
  id: string;
  phoneNumber: string;
  amount: string;
  status: string;
  transactionId?: string;
  retryCount: number;
  maxRetries: number;
  nextRetryAt?: string;
  isDeadLettered: boolean;
  errorMessage?: string;
  createdAt: string;
}

interface RetryLogEntry {
  id: string;
  attemptNumber: number;
  success: boolean;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  triggeredBy: "auto" | "manual" | "recovery";
}

interface PaymentRetryManagementProps {
  payment: Payment;
  onRetry?: () => void;
  onRecover?: () => void;
}

/**
 * Retry Status Badge Component
 */
const RetryStatusBadge: React.FC<{ payment: Payment }> = ({ payment }) => {
  if (payment.isDeadLettered) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-medium">
        <AlertTriangle size={14} />
        Dead Letter
      </div>
    );
  }

  if (payment.nextRetryAt && new Date(payment.nextRetryAt) > new Date()) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-medium">
        <Clock size={14} />
        Pending Retry
      </div>
    );
  }

  if (payment.status === "COMPLETED") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
        <CheckCircle size={14} />
        Success
      </div>
    );
  }

  if (payment.status === "FAILED" || payment.retryCount > 0) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-medium">
        <AlertTriangle size={14} />
        Failed ({payment.retryCount}/{payment.maxRetries})
      </div>
    );
  }

  return null;
};

/**
 * Retry History Component
 */
const RetryHistoryPanel: React.FC<{ paymentId: string }> = ({ paymentId }) => {
  const { data, isLoading, error } = useQuery(
    ["payment-retry-history", paymentId],
    () => apiClient.get(`/payments/${paymentId}/retry-history`),
    { refetchInterval: 10000 }, // Refresh every 10 seconds
  );

  if (isLoading) {
    return (
      <div className="text-center py-8 text-gray-500">
        Loading retry history...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-500">
        Failed to load retry history
      </div>
    );
  }

  const { retryHistory } = data;

  if (!retryHistory || retryHistory.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">No retry history</div>
    );
  }

  return (
    <div className="space-y-3">
      {retryHistory.map((attempt: RetryLogEntry, index: number) => (
        <div
          key={attempt.id}
          className="border rounded-lg p-4 bg-gray-50 hover:bg-gray-100 transition"
        >
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-8 h-8 bg-gray-200 rounded-full text-sm font-semibold">
                {attempt.attemptNumber}
              </div>
              <div>
                <p className="font-medium text-sm">
                  Attempt {attempt.attemptNumber}
                </p>
                <p className="text-xs text-gray-500">
                  {attempt.triggeredBy === "auto" && "🔄 Automatic"}
                  {attempt.triggeredBy === "manual" && "👤 Manual"}
                  {attempt.triggeredBy === "recovery" && "🆘 Recovery"}
                </p>
              </div>
            </div>
            {attempt.success ? (
              <CheckCircle className="text-green-600" size={20} />
            ) : (
              <AlertTriangle className="text-red-600" size={20} />
            )}
          </div>

          {attempt.startedAt && (
            <div className="text-xs text-gray-600 space-y-1">
              <p>
                <strong>Started:</strong>{" "}
                {formatDate(new Date(attempt.startedAt))}
              </p>
              {attempt.completedAt && (
                <p>
                  <strong>Completed:</strong>{" "}
                  {formatDate(new Date(attempt.completedAt))}
                </p>
              )}
              {attempt.errorMessage && !attempt.success && (
                <p className="text-red-600">
                  <strong>Error:</strong> {attempt.errorMessage}
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

/**
 * Retry Actions Component
 */
const RetryActionsPanel: React.FC<{
  payment: Payment;
  onSuccess?: () => void;
}> = ({ payment, onSuccess }) => {
  const [showFallbackForm, setShowFallbackForm] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("");

  // Manual retry mutation
  const retryMutation = useMutation(
    () =>
      apiClient.post(`/payments/${payment.id}/retry`, {
        maxRetries: 3,
        strategy: "exponential",
      }),
    {
      onSuccess: () => {
        Toast.success("Retry scheduled successfully");
        onSuccess?.();
      },
      onError: (error: any) => {
        Toast.error(error.response?.data?.error || "Failed to schedule retry");
      },
    },
  );

  // Dead-letter recovery mutation
  const recoverMutation = useMutation(
    (reason: string) =>
      apiClient.post(`/payments/${payment.id}/dead-letter/recover`, { reason }),
    {
      onSuccess: () => {
        Toast.success("Payment recovered and retry scheduled");
        onSuccess?.();
      },
      onError: (error: any) => {
        Toast.error(error.response?.data?.error || "Failed to recover payment");
      },
    },
  );

  // Fallback provider recovery mutation
  const fallbackMutation = useMutation(
    (fallbackProviderId: string) =>
      apiClient.post(`/payments/${payment.id}/fallback-recovery`, {
        fallbackProviderId,
      }),
    {
      onSuccess: () => {
        Toast.success("Fallback recovery initiated");
        setShowFallbackForm(false);
        onSuccess?.();
      },
      onError: (error: any) => {
        Toast.error(
          error.response?.data?.error || "Failed to initiate fallback recovery",
        );
      },
    },
  );

  return (
    <div className="space-y-4">
      {/* Retry Status */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm font-medium text-blue-900 mb-2">Retry Status</p>
        <div className="space-y-2 text-sm text-blue-800">
          <p>
            <strong>Attempts:</strong> {payment.retryCount} /{" "}
            {payment.maxRetries}
          </p>
          {payment.nextRetryAt && (
            <p>
              <strong>Next Retry:</strong>{" "}
              {new Date(payment.nextRetryAt) > new Date()
                ? `in ${Math.round((new Date(payment.nextRetryAt).getTime() - Date.now()) / 1000)}s`
                : "now"}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        {/* Manual Retry */}
        {payment.retryCount < payment.maxRetries && !payment.isDeadLettered && (
          <button
            onClick={() => retryMutation.mutate()}
            disabled={retryMutation.isLoading}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            {retryMutation.isLoading ? "Scheduling..." : "Retry Now"}
          </button>
        )}

        {/* Recover from Dead Letter */}
        {payment.isDeadLettered && (
          <button
            onClick={() => {
              const reason = prompt(
                "Why are you recovering this payment? (Explain the fix you made)",
              );
              if (reason) {
                recoverMutation.mutate(reason);
              }
            }}
            disabled={recoverMutation.isLoading}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
          >
            <RotateCcw size={16} />
            {recoverMutation.isLoading ? "Recovering..." : "Recover"}
          </button>
        )}

        {/* Fallback Provider Recovery */}
        <button
          onClick={() => setShowFallbackForm(!showFallbackForm)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
        >
          <Settings size={16} />
          Fallback
        </button>

        {/* Download Logs */}
        <button
          onClick={() => {
            // TODO: Implement log download
            Toast.info("Log download coming soon");
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
        >
          <Download size={16} />
          Export
        </button>
      </div>

      {/* Fallback Provider Form */}
      {showFallbackForm && (
        <div className="border rounded-lg p-4 bg-gray-50">
          <p className="text-sm font-medium mb-3">Select Fallback Provider</p>
          <div className="space-y-2">
            {["AIRTEL", "MPESA", "MTN", "MPAMBA"].map((provider) => (
              <label key={provider} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="fallback-provider"
                  value={provider}
                  checked={selectedProvider === provider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                />
                <span className="text-sm">{provider}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => {
              if (selectedProvider) {
                fallbackMutation.mutate(selectedProvider);
              } else {
                Toast.error("Please select a provider");
              }
            }}
            disabled={fallbackMutation.isLoading || !selectedProvider}
            className="mt-3 w-full px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm font-medium"
          >
            {fallbackMutation.isLoading
              ? "Initiating..."
              : "Initiate Fallback Recovery"}
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Main Payment Retry Management Component
 */
export const PaymentRetryManagement: React.FC<PaymentRetryManagementProps> = ({
  payment,
  onRetry,
  onRecover,
}) => {
  const [expandedSection, setExpandedSection] = useState<
    "history" | "actions" | null
  >("actions");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Activity size={20} className="text-gray-600" />
          <h3 className="text-lg font-semibold">Retry Management</h3>
        </div>
        <RetryStatusBadge payment={payment} />
      </div>

      {/* Payment Summary */}
      <div className="bg-white border rounded-lg p-4 space-y-2 text-sm">
        <p>
          <strong>Phone:</strong> {payment.phoneNumber}
        </p>
        <p>
          <strong>Amount:</strong> {formatCurrency(payment.amount)}
        </p>
        <p>
          <strong>Status:</strong> {payment.status}
        </p>
        {payment.errorMessage && (
          <p className="text-red-600">
            <strong>Error:</strong> {payment.errorMessage}
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 flex gap-0">
        <button
          onClick={() => setExpandedSection("actions")}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition ${
            expandedSection === "actions"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          Actions
        </button>
        <button
          onClick={() => setExpandedSection("history")}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition ${
            expandedSection === "history"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          History
        </button>
      </div>

      {/* Tab Content */}
      {expandedSection === "actions" && (
        <RetryActionsPanel payment={payment} onSuccess={onRetry} />
      )}
      {expandedSection === "history" && (
        <RetryHistoryPanel paymentId={payment.id} />
      )}
    </div>
  );
};

export default PaymentRetryManagement;
