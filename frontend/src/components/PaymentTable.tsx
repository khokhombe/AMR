import React from "react";
import { CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { formatDate, formatCurrency } from "@/utils/formatting";

interface Payment {
  id: string;
  phoneNumber: string;
  amount: string;
  status: string;
  transactionId?: string;
  sentAt?: string;
  processedAt?: string;
  errorMessage?: string;
}

interface PaymentTableProps {
  payments: Payment[];
  isLoading?: boolean;
  onRetry?: (paymentId: string) => void;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case "CONFIRMED":
      return <CheckCircle size={20} className="text-green-600" />;
    case "FAILED":
      return <XCircle size={20} className="text-red-600" />;
    case "PENDING":
    case "SENT":
      return <Clock size={20} className="text-yellow-600" />;
    default:
      return <AlertCircle size={20} className="text-gray-600" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "CONFIRMED":
      return "text-green-700 bg-green-50";
    case "FAILED":
      return "text-red-700 bg-red-50";
    case "PENDING":
    case "SENT":
      return "text-yellow-700 bg-yellow-50";
    default:
      return "text-gray-700 bg-gray-50";
  }
};

export const PaymentTable: React.FC<PaymentTableProps> = ({
  payments,
  isLoading = false,
  onRetry,
}) => {
  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="text-gray-500">Loading payments...</div>
      </div>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-lg shadow">
        <div className="text-gray-400 mb-2">No payments found</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Phone Number
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Amount
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Status
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Transaction ID
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Sent At
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Actions
            </th>
          </tr>
        </thead>
        <tbody divide-y>
          {payments.map((payment) => (
            <tr key={payment.id} className="hover:bg-gray-50 transition">
              <td className="px-6 py-4 font-medium text-gray-900">
                {payment.phoneNumber}
              </td>
              <td className="px-6 py-4 font-medium text-gray-900">
                {formatCurrency(parseFloat(payment.amount))}
              </td>
              <td className="px-6 py-4">
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(payment.status)}`}
                >
                  {getStatusIcon(payment.status)}
                  {payment.status}
                </div>
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                {payment.transactionId || "-"}
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                {payment.sentAt ? formatDate(payment.sentAt) : "-"}
              </td>
              <td className="px-6 py-4">
                {payment.status === "FAILED" && onRetry && (
                  <button
                    onClick={() => onRetry(payment.id)}
                    className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                  >
                    Retry
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
