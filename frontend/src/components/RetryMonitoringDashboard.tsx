/**
 * Retry Monitoring Dashboard
 * Shows real-time retry statistics, pending retries, and dead-lettered payments
 */

import React from "react";
import {
  RotateCw,
  AlertTriangle,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import {
  useRetryStats,
  usePendingRetries,
  useDeadLetterQueue,
} from "@/hooks/usePaymentRetry";
import { formatDate } from "@/utils/formatting";
import { DataTable } from "@/components/DataTable";

/**
 * Retry Statistics Card
 */
const RetryStatsCard: React.FC = () => {
  const { stats, isLoading } = useRetryStats();

  if (isLoading) {
    return <div className="text-center py-8">Loading statistics...</div>;
  }

  if (!stats) {
    return (
      <div className="text-center py-8 text-gray-500">
        No statistics available
      </div>
    );
  }

  const cards = [
    {
      label: "Total Payments",
      value: stats.totalPayments.toLocaleString(),
      icon: <CheckCircle className="text-blue-500" size={24} />,
      bg: "bg-blue-50",
    },
    {
      label: "Pending Retries",
      value: stats.pendingRetries.toLocaleString(),
      icon: <Clock className="text-yellow-500" size={24} />,
      bg: "bg-yellow-50",
    },
    {
      label: "Dead Lettered",
      value: stats.deadLettered.toLocaleString(),
      icon: <AlertTriangle className="text-red-500" size={24} />,
      bg: "bg-red-50",
    },
    {
      label: "Success Rate",
      value: `${stats.successRate.toFixed(1)}%`,
      icon: <TrendingUp className="text-green-500" size={24} />,
      bg: "bg-green-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div key={card.label} className={`${card.bg} rounded-lg p-6 border`}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-gray-600 text-sm font-medium">{card.label}</p>
            {card.icon}
          </div>
          <p className="text-3xl font-bold text-gray-900">{card.value}</p>
        </div>
      ))}
    </div>
  );
};

/**
 * Pending Retries List
 */
const PendingRetriesList: React.FC = () => {
  const { payments, count, isLoading } = usePendingRetries();

  if (isLoading) {
    return <div className="text-center py-8">Loading pending retries...</div>;
  }

  if (count === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        ✅ All caught up! No payments pending retry.
      </div>
    );
  }

  const columns = [
    {
      header: "Phone",
      accessorKey: "phoneNumber",
    },
    {
      header: "Amount",
      accessorKey: "amount",
      cell: (value: string) => `MK ${parseFloat(value).toLocaleString()}`,
    },
    {
      header: "Attempts",
      accessorKey: "retryCount",
      cell: (value: number, row: any) => `${value}/${row.maxRetries}`,
    },
    {
      header: "Next Retry",
      accessorKey: "nextRetryAt",
      cell: (value: string) => {
        if (!value) return "-";
        const date = new Date(value);
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();

        if (diffMs < 0) return "Ready";
        if (diffMs < 60000) return `${Math.round(diffMs / 1000)}s`;
        if (diffMs < 3600000) return `${Math.round(diffMs / 60000)}m`;
        return `${Math.round(diffMs / 3600000)}h`;
      },
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: (value: string) => (
        <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
          {value}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="text-yellow-500" size={20} />
        <h3 className="text-lg font-semibold">Pending Retries</h3>
        <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-sm font-medium">
          {count}
        </span>
      </div>

      <DataTable columns={columns} data={payments} />
    </div>
  );
};

/**
 * Dead Letter Queue
 */
const DeadLetterQueuePanel: React.FC = () => {
  const { payments, count, isLoading } = useDeadLetterQueue();

  if (isLoading) {
    return <div className="text-center py-8">Loading dead-letter queue...</div>;
  }

  if (count === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        ✅ No dead-lettered payments. Everything is being retried successfully!
      </div>
    );
  }

  return (
    <div className="border border-red-200 bg-red-50 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-4">
        <AlertTriangle className="text-red-600" size={24} />
        <h3 className="text-lg font-semibold text-red-900">
          Dead Letter Queue
        </h3>
        <span className="bg-red-200 text-red-800 px-3 py-1 rounded-full text-sm font-medium ml-auto">
          {count} Requiring Manual Review
        </span>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {payments.map((payment: any) => (
          <div
            key={payment.id}
            className="bg-white border border-red-200 rounded-lg p-4 hover:shadow-md transition"
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <p className="font-medium text-sm">{payment.phoneNumber}</p>
                <p className="text-xs text-gray-500">
                  MK {parseFloat(payment.amount).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-red-600">
                  Dead Lettered
                </p>
                <p className="text-xs text-gray-500">
                  {formatDate(new Date(payment.deadLetteredAt))}
                </p>
              </div>
            </div>

            {payment.deadLetterReason && (
              <div className="bg-red-50 border border-red-100 rounded p-2 text-xs text-red-700 mb-3">
                <strong>Reason:</strong> {payment.deadLetterReason}
              </div>
            )}

            {payment.retryHistory && payment.retryHistory.length > 0 && (
              <div className="text-xs text-gray-600">
                <p>
                  <strong>Last Attempt:</strong>{" "}
                  {payment.retryHistory[0].attemptNumber} -{" "}
                  {payment.retryHistory[0].success ? "✅ Success" : "❌ Failed"}
                </p>
                {payment.retryHistory[0].errorMessage && (
                  <p className="text-red-600 mt-1">
                    <strong>Error:</strong>{" "}
                    {payment.retryHistory[0].errorMessage}
                  </p>
                )}
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-gray-200 flex gap-2">
              <button className="flex-1 text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 font-medium">
                View Details
              </button>
              <button className="flex-1 text-xs px-2 py-1 bg-orange-100 text-orange-700 rounded hover:bg-orange-200 font-medium">
                Recover
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Main Retry Monitoring Dashboard
 */
export const RetryMonitoringDashboard: React.FC = () => {
  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <RotateCw className="text-blue-600" size={32} />
        <div>
          <h1 className="text-3xl font-bold">Retry Monitoring</h1>
          <p className="text-gray-600">
            Track payment retries and recovery status
          </p>
        </div>
      </div>

      {/* Statistics Cards */}
      <section>
        <RetryStatsCard />
      </section>

      {/* Pending Retries */}
      <section className="bg-white rounded-lg border p-6">
        <PendingRetriesList />
      </section>

      {/* Dead Letter Queue */}
      <section>
        <DeadLetterQueuePanel />
      </section>

      {/* Information Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
          <AlertCircle size={20} />
          How Retry Works
        </h3>
        <ul className="space-y-2 text-sm text-blue-800">
          <li>
            • <strong>Automatic Retry:</strong> Failed payments retry
            automatically with exponential backoff
          </li>
          <li>
            • <strong>Exponential Backoff:</strong> 1s → 2s → 4s → 8s → ... (up
            to 60s)
          </li>
          <li>
            • <strong>Max Retries:</strong> After 3 attempts, payments move to
            dead-letter queue
          </li>
          <li>
            • <strong>Manual Recovery:</strong> Use "Recover" button after
            fixing the root cause
          </li>
          <li>
            • <strong>Fallback Provider:</strong> Try alternative provider if
            primary fails
          </li>
        </ul>
      </div>
    </div>
  );
};

export default RetryMonitoringDashboard;
