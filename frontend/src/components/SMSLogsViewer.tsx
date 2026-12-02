import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Download,
  RefreshCw,
  MessageSquare,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
} from "lucide-react";

interface SMSLog {
  id: string;
  direction: "INCOMING" | "OUTGOING";
  provider: string;
  fromNumber: string;
  toNumber: string;
  message: string;
  status: "SENT" | "DELIVERED" | "FAILED" | "QUEUED" | "PARSED";
  parsed: boolean;
  parsedData?: {
    reference?: string;
    amount?: number;
    status?: string;
  };
  messageId: string;
  createdAt: string;
  errorMessage?: string;
}

interface SMSLogsViewerProps {
  autoRefresh?: boolean;
  refreshInterval?: number;
}

const statusColors: Record<
  string,
  { bg: string; text: string; icon: React.ReactNode }
> = {
  SENT: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    icon: <MessageSquare className="w-4 h-4" />,
  },
  DELIVERED: {
    bg: "bg-green-50",
    text: "text-green-700",
    icon: <CheckCircle className="w-4 h-4" />,
  },
  FAILED: {
    bg: "bg-red-50",
    text: "text-red-700",
    icon: <XCircle className="w-4 h-4" />,
  },
  QUEUED: {
    bg: "bg-yellow-50",
    text: "text-yellow-700",
    icon: <Clock className="w-4 h-4" />,
  },
  PARSED: {
    bg: "bg-purple-50",
    text: "text-purple-700",
    icon: <CheckCircle className="w-4 h-4" />,
  },
};

export const SMSLogsViewer: React.FC<SMSLogsViewerProps> = ({
  autoRefresh = true,
  refreshInterval = 5000,
}) => {
  const [logs, setLogs] = useState<SMSLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterDirection, setFilterDirection] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchLogs = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
      });

      if (filterStatus) params.append("status", filterStatus);
      if (filterDirection) params.append("direction", filterDirection);
      if (searchTerm) params.append("search", searchTerm);

      const response = await fetch(
        `http://localhost:3000/api/sms/logs?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") || "test-token"}`,
          },
        },
      );

      if (!response.ok) throw new Error("Failed to fetch SMS logs");

      const data = await response.json();
      setLogs(data.logs || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, pageSize, filterStatus, filterDirection, searchTerm]);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(fetchLogs, refreshInterval);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval]);

  const handleExport = () => {
    const csv = [
      ["Date", "Direction", "Provider", "Phone", "Status", "Message"],
      ...logs.map((log) => [
        new Date(log.createdAt).toLocaleString(),
        log.direction,
        log.provider,
        log.toNumber,
        log.status,
        log.message.substring(0, 50),
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sms-logs-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <div className="w-full bg-white rounded-lg shadow-md p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-blue-600" />
          <h2 className="text-2xl font-bold text-gray-900">SMS Logs</h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex gap-4 items-center">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by reference, phone, or message..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Status</option>
            <option value="SENT">Sent</option>
            <option value="DELIVERED">Delivered</option>
            <option value="FAILED">Failed</option>
            <option value="QUEUED">Queued</option>
            <option value="PARSED">Parsed</option>
          </select>

          {/* Direction Filter */}
          <select
            value={filterDirection}
            onChange={(e) => {
              setFilterDirection(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Directions</option>
            <option value="INCOMING">Incoming</option>
            <option value="OUTGOING">Outgoing</option>
          </select>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-red-700">{error}</div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin">
            <RefreshCw className="w-8 h-8 text-blue-600" />
          </div>
        </div>
      )}

      {/* SMS Logs Table */}
      {!loading && logs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 border-b border-gray-300">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Date/Time
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Direction
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Phone
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Provider
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Message
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-semibold text-gray-700">
                  Details
                </th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, idx) => {
                const statusColor = statusColors[log.status];
                const isIncoming = log.direction === "INCOMING";
                const phone = isIncoming ? log.fromNumber : log.toNumber;

                return (
                  <tr
                    key={log.id}
                    className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                  >
                    <td className="px-4 py-3 text-gray-900">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          isIncoming
                            ? "bg-green-100 text-green-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {log.direction}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700 font-mono text-xs">
                      {phone}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{log.provider}</td>
                    <td
                      className="px-4 py-3 text-gray-700 max-w-xs truncate"
                      title={log.message}
                    >
                      {log.message}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full ${statusColor.bg}`}
                      >
                        {statusColor.icon}
                        <span
                          className={`text-xs font-medium ${statusColor.text}`}
                        >
                          {log.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {log.parsed && log.parsedData && (
                        <div className="space-y-1">
                          {log.parsedData.reference && (
                            <div>Ref: {log.parsedData.reference}</div>
                          )}
                          {log.parsedData.amount && (
                            <div>Amt: K{log.parsedData.amount}</div>
                          )}
                        </div>
                      )}
                      {log.errorMessage && (
                        <div className="text-red-600">{log.errorMessage}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty State */}
      {!loading && logs.length === 0 && (
        <div className="text-center py-12">
          <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No SMS logs found</p>
        </div>
      )}

      {/* Pagination */}
      {!loading && logs.length > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
          <div className="text-sm text-gray-600">
            Page {page} of {totalPages} ({logs.length} items shown)
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 hover:bg-gray-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SMSLogsViewer;
