import React from "react";
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  CheckSquare,
  ArrowRightLeft,
} from "lucide-react";

interface ParsedData {
  reference?: string;
  amount?: number;
  status?: string;
  timestamp?: string;
}

interface SMSLog {
  id: string;
  direction: "INCOMING" | "OUTGOING";
  provider: string;
  fromNumber: string;
  toNumber: string;
  message: string;
  status: "SENT" | "DELIVERED" | "FAILED" | "QUEUED" | "PARSED";
  parsed: boolean;
  parsedData?: ParsedData;
  messageId: string;
  createdAt: string;
  errorMessage?: string;
}

interface SMSTimelineProps {
  smsLogs: SMSLog[];
  paymentId: string;
  onRetry?: (smsLogId: string) => void;
}

const statusConfig = {
  SENT: {
    icon: <Send className="w-5 h-5" />,
    bg: "bg-blue-50",
    borderColor: "border-blue-200",
    textColor: "text-blue-700",
    label: "Sent",
  },
  DELIVERED: {
    icon: <CheckCircle2 className="w-5 h-5" />,
    bg: "bg-green-50",
    borderColor: "border-green-200",
    textColor: "text-green-700",
    label: "Delivered",
  },
  FAILED: {
    icon: <AlertCircle className="w-5 h-5" />,
    bg: "bg-red-50",
    borderColor: "border-red-200",
    textColor: "text-red-700",
    label: "Failed",
  },
  QUEUED: {
    icon: <Clock className="w-5 h-5" />,
    bg: "bg-yellow-50",
    borderColor: "border-yellow-200",
    textColor: "text-yellow-700",
    label: "Queued",
  },
  PARSED: {
    icon: <CheckSquare className="w-5 h-5" />,
    bg: "bg-purple-50",
    borderColor: "border-purple-200",
    textColor: "text-purple-700",
    label: "Parsed",
  },
};

export const SMSTimeline: React.FC<SMSTimelineProps> = ({
  smsLogs,
  onRetry,
}) => {
  if (!smsLogs || smsLogs.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-center">
        <p className="text-sm text-gray-600">No SMS history for this payment</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">SMS History</h3>

      <div className="space-y-3">
        {smsLogs.map((log, index) => {
          const config =
            statusConfig[log.status as keyof typeof statusConfig] ||
            statusConfig.SENT;
          const isIncoming = log.direction === "INCOMING";

          return (
            <div
              key={log.id}
              className={`relative rounded-lg border-2 p-4 ${config.bg} ${config.borderColor}`}
            >
              {/* Timeline line */}
              {index < smsLogs.length - 1 && (
                <div
                  className="absolute left-7 top-16 h-6 w-0.5 bg-gray-300"
                  aria-hidden="true"
                />
              )}

              {/* Main content */}
              <div className="flex gap-4">
                {/* Icon */}
                <div className={`flex-shrink-0 ${config.textColor}`}>
                  {config.icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {isIncoming ? "Incoming SMS" : "Outgoing SMS"}
                      </p>
                      <p className={`text-sm ${config.textColor}`}>
                        {config.label} • {log.provider}
                      </p>
                    </div>
                    <span className="flex-shrink-0 text-xs text-gray-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Message content */}
                  <div className="mt-3 bg-white rounded border border-gray-200 p-3">
                    <p className="text-sm text-gray-700 break-words">
                      {log.message}
                    </p>
                    {log.errorMessage && (
                      <p className="mt-2 text-xs text-red-600">
                        <span className="font-semibold">Error:</span>{" "}
                        {log.errorMessage}
                      </p>
                    )}
                  </div>

                  {/* Phone numbers */}
                  <div className="mt-3 text-xs text-gray-600 space-y-1">
                    {log.fromNumber && (
                      <p>
                        <span className="font-semibold">From:</span>{" "}
                        {log.fromNumber}
                      </p>
                    )}
                    {log.toNumber && (
                      <p>
                        <span className="font-semibold">To:</span>{" "}
                        {log.toNumber}
                      </p>
                    )}
                    {log.messageId && (
                      <p>
                        <span className="font-semibold">Message ID:</span>{" "}
                        {log.messageId}
                      </p>
                    )}
                  </div>

                  {/* Parsed data */}
                  {log.parsed && log.parsedData && (
                    <div className="mt-3 rounded bg-blue-50 border border-blue-100 p-2">
                      <p className="text-xs font-semibold text-blue-900 mb-2">
                        Parsed Data
                      </p>
                      <div className="space-y-1 text-xs text-blue-800">
                        {log.parsedData.reference && (
                          <p>
                            <span className="font-semibold">Reference:</span>{" "}
                            {log.parsedData.reference}
                          </p>
                        )}
                        {log.parsedData.amount && (
                          <p>
                            <span className="font-semibold">Amount:</span> K
                            {log.parsedData.amount.toLocaleString()}
                          </p>
                        )}
                        {log.parsedData.status && (
                          <p>
                            <span className="font-semibold">Status:</span>{" "}
                            {log.parsedData.status}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Retry button for failed SMS */}
                  {log.status === "FAILED" && onRetry && (
                    <div className="mt-3">
                      <button
                        onClick={() => onRetry(log.id)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 underline"
                      >
                        Retry SMS
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SMSTimeline;
