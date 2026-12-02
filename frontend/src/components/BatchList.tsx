import React from "react";
import {
  Download,
  Eye,
  Trash2,
  MoreVertical,
  Clock,
  AlertCircle,
} from "lucide-react";
import { formatDate, formatCurrency } from "@/utils/formatting";

interface Batch {
  id: string;
  name: string;
  status: string;
  totalCount: number;
  successCount: number;
  failureCount: number;
  totalAmount: string;
  createdAt: string;
  fraudRiskScore?: number;
}

interface BatchListProps {
  batches: Batch[];
  isLoading?: boolean;
  onView?: (batch: Batch) => void;
  onDelete?: (batchId: string) => void;
  onExport?: (batchId: string) => void;
}

const getStatusBadge = (status: string) => {
  const statusConfig: Record<
    string,
    { bg: string; text: string; icon: React.ReactNode }
  > = {
    DRAFT: {
      bg: "bg-gray-100",
      text: "text-gray-800",
      icon: <Clock size={16} />,
    },
    UPLOADED: {
      bg: "bg-blue-100",
      text: "text-blue-800",
      icon: <Clock size={16} />,
    },
    PROCESSING: {
      bg: "bg-yellow-100",
      text: "text-yellow-800",
      icon: <Clock size={16} />,
    },
    COMPLETED: {
      bg: "bg-green-100",
      text: "text-green-800",
      icon: <Clock size={16} />,
    },
    FAILED: {
      bg: "bg-red-100",
      text: "text-red-800",
      icon: <AlertCircle size={16} />,
    },
  };

  const config = statusConfig[status] || statusConfig.DRAFT;
  return (
    <span
      className={`${config.bg} ${config.text} px-3 py-1 rounded-full text-sm font-medium flex items-center gap-1 w-fit`}
    >
      {config.icon}
      {status}
    </span>
  );
};

const getRiskBadge = (score?: number) => {
  if (!score) return null;
  if (score >= 75)
    return (
      <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium">
        High Risk
      </span>
    );
  if (score >= 40)
    return (
      <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium">
        Medium Risk
      </span>
    );
  return null;
};

export const BatchList: React.FC<BatchListProps> = ({
  batches,
  isLoading = false,
  onView,
  onDelete,
  onExport,
}) => {
  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="text-gray-500">Loading batches...</div>
      </div>
    );
  }

  if (!batches || batches.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-lg shadow">
        <div className="text-gray-400 mb-2">No batches found</div>
        <p className="text-gray-500 text-sm">
          Create a new batch to get started
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <table className="w-full">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Batch Name
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Status
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Items
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Amount
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Created
            </th>
            <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
              Actions
            </th>
          </tr>
        </thead>
        <tbody divide-y>
          {batches.map((batch) => (
            <tr key={batch.id} className="hover:bg-gray-50 transition">
              <td className="px-6 py-4">
                <div>
                  <div className="font-medium text-gray-900">{batch.name}</div>
                  {batch.fraudRiskScore && (
                    <div className="mt-1">
                      {getRiskBadge(batch.fraudRiskScore)}
                    </div>
                  )}
                </div>
              </td>
              <td className="px-6 py-4">{getStatusBadge(batch.status)}</td>
              <td className="px-6 py-4 text-sm text-gray-600">
                <div>{batch.totalCount} total</div>
                <div className="text-green-600">✓ {batch.successCount}</div>
                {batch.failureCount > 0 && (
                  <div className="text-red-600">✗ {batch.failureCount}</div>
                )}
              </td>
              <td className="px-6 py-4 font-medium text-gray-900">
                {formatCurrency(parseFloat(batch.totalAmount))}
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                {formatDate(batch.createdAt)}
              </td>
              <td className="px-6 py-4">
                <div className="flex gap-2">
                  {onView && (
                    <button
                      onClick={() => onView(batch)}
                      className="p-1 hover:bg-blue-100 rounded text-blue-600"
                      title="View details"
                    >
                      <Eye size={18} />
                    </button>
                  )}
                  {onExport && (
                    <button
                      onClick={() => onExport(batch.id)}
                      className="p-1 hover:bg-green-100 rounded text-green-600"
                      title="Export batch"
                    >
                      <Download size={18} />
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(batch.id)}
                      className="p-1 hover:bg-red-100 rounded text-red-600"
                      title="Delete batch"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
