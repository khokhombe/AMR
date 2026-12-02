import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw, AlertCircle } from "lucide-react";
import { apiClient } from "@/services/api-client";
import { PageHeader } from "@/components/PageShell";
import SMSTimeline from "@/components/SMSTimeline";
import SMSStatusBadge from "@/components/SMSStatusBadge";

interface SMSLog {
  id: string;
  direction: "INCOMING" | "OUTGOING";
  provider: string;
  fromNumber: string;
  toNumber: string;
  message: string;
  status: "SENT" | "DELIVERED" | "FAILED" | "QUEUED" | "PARSED";
  parsed: boolean;
  parsedData?: any;
  messageId: string;
  createdAt: string;
  errorMessage?: string;
}

interface Payment {
  id: string;
  batchId: string;
  phoneNumber: string;
  amount: number;
  status: string;
  transactionId: string;
  sentAt?: string;
  confirmedAt?: string;
  createdAt: string;
  smsLogs?: SMSLog[];
}

export const PaymentDetailPage: React.FC = () => {
  const { paymentId } = useParams<{ paymentId: string }>();
  const navigate = useNavigate();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const loadPayment = async () => {
      setIsLoading(true);
      setError("");

      try {
        const response = await apiClient.getPayment(paymentId!);
        setPayment(response.data?.payment || response.payment);
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message || "Failed to load payment";
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    if (paymentId) {
      loadPayment();
    }
  }, [paymentId]);

  const handleRetryPayment = async () => {
    if (!paymentId) return;

    setRetrying(true);
    setError("");

    try {
      await apiClient.retrySMS(paymentId);
      // Reload payment to show new SMS log
      const response = await apiClient.getPayment(paymentId);
      setPayment(response.data?.payment || response.payment);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || "Failed to retry SMS";
      setError(errorMessage);
    } finally {
      setRetrying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Payment details"
          description="Review the selected payment and its SMS activity."
          eyebrow="Payments"
        />
        <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="text-center">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-primary-600" />
            <p className="text-slate-600">Loading payment details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error && !payment) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Payment details"
          description="Review the selected payment and its SMS activity."
          eyebrow="Payments"
        />
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
            <div>
              <h3 className="font-semibold text-red-900">Error</h3>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Payment details"
          description="Review the selected payment and its SMS activity."
          eyebrow="Payments"
        />
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-slate-600">Payment not found</p>
        </div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    SENT: "bg-blue-100 text-blue-800",
    CONFIRMED: "bg-green-100 text-green-800",
    FAILED: "bg-red-100 text-red-800",
    PENDING: "bg-yellow-100 text-yellow-800",
  };

  const statusBg = statusColors[payment.status] || "bg-gray-100 text-gray-800";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment details"
        description="Review the selected payment and its SMS activity."
        eyebrow="Payments"
        actions={
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to payments
          </button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
            <div>
              <h3 className="font-semibold text-red-900">Error</h3>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Amount
              </label>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                K{Number(payment.amount).toLocaleString()}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Recipient phone
              </label>
              <p className="mt-1 text-lg text-slate-900">
                {payment.phoneNumber}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Transaction reference
              </label>
              <p className="mt-1 font-mono text-sm text-slate-900">
                {payment.transactionId}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Sent at
                </label>
                <p className="mt-1 text-sm text-slate-600">
                  {payment.sentAt
                    ? new Date(payment.sentAt).toLocaleString()
                    : "Not sent"}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Confirmed at
                </label>
                <p className="mt-1 text-sm text-slate-600">
                  {payment.confirmedAt
                    ? new Date(payment.confirmedAt).toLocaleString()
                    : "Not confirmed"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            Status
          </h3>

          <div className="space-y-4">
            <div>
              <span
                className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${statusBg}`}
              >
                {payment.status}
              </span>
            </div>

            {payment.smsLogs && payment.smsLogs.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Latest SMS status
                </p>
                <SMSStatusBadge
                  status={payment.smsLogs[0].status as any}
                  direction={payment.smsLogs[0].direction}
                />
              </div>
            )}

            {payment.status === "SENT" && payment.smsLogs && (
              <div className="border-t border-slate-200 pt-4">
                <button
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:bg-slate-400"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`}
                  />
                  {retrying ? "Retrying..." : "Retry SMS"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {payment.smsLogs && payment.smsLogs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <SMSTimeline
            smsLogs={payment.smsLogs}
            paymentId={payment.id}
            onRetry={() => handleRetryPayment()}
          />
        </div>
      )}

      {(!payment.smsLogs || payment.smsLogs.length === 0) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center shadow-sm">
          <p className="text-slate-600">No SMS history for this payment</p>
        </div>
      )}
    </div>
  );
};

export default PaymentDetailPage;
