import { useEffect, useState } from "react";
import {
  FileText,
  Download,
  Filter,
  ChevronDown,
  Clock,
  User,
} from "lucide-react";
import { apiClient } from "@/services/api-client";

interface AuditLog {
  id: string;
  type: string;
  resource: string;
  action: string;
  userId: string;
  timestamp: string;
  changes?: Record<string, any>;
  details?: string;
}

export default function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    type: "",
    resource: "",
    startDate: "",
    endDate: "",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getAdminAuditLogs({
        type: filters.type || undefined,
        resource: filters.resource || undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        limit: 50,
      });
      setLogs(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err: any) {
      console.error("Error fetching audit logs:", err);
      setError("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filters]);

  const handleExport = () => {
    const csv = [
      ["Timestamp", "Type", "Resource", "Action", "User", "Details"].join(","),
      ...logs.map((log) =>
        [
          new Date(log.timestamp).toLocaleString(),
          log.type,
          log.resource,
          log.action,
          log.userId,
          log.details || "",
        ]
          .map((field) => `"${String(field).replace(/"/g, '""')}"`)
          .join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString()}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      PAYMENT: "bg-blue-100 text-blue-800",
      FRAUD_DETECTION: "bg-red-100 text-red-800",
      RECONCILIATION: "bg-green-100 text-green-800",
      AUDIT: "bg-purple-100 text-purple-800",
      AUTH: "bg-yellow-100 text-yellow-800",
      SYSTEM: "bg-gray-100 text-gray-800",
    };
    return colors[type] || colors.SYSTEM;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-12 bg-gray-100 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-blue-600" />
          <h3 className="text-lg font-bold text-gray-900">Audit Log</h3>
          <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
            {logs.length}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors text-sm font-medium"
          >
            <Filter className="w-4 h-4" />
            Filters
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                showFilters ? "rotate-180" : ""
              }`}
            />
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-100 hover:bg-blue-200 transition-colors text-blue-700 text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-gray-50 rounded-lg p-4 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Type
              </label>
              <select
                value={filters.type}
                onChange={(e) =>
                  setFilters({ ...filters, type: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Types</option>
                <option value="PAYMENT">Payment</option>
                <option value="FRAUD_DETECTION">Fraud Detection</option>
                <option value="RECONCILIATION">Reconciliation</option>
                <option value="AUTH">Authentication</option>
                <option value="SYSTEM">System</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Resource
              </label>
              <input
                type="text"
                value={filters.resource}
                onChange={(e) =>
                  setFilters({ ...filters, resource: e.target.value })
                }
                placeholder="e.g., Payment, Provider"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) =>
                  setFilters({ ...filters, startDate: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) =>
                  setFilters({ ...filters, endDate: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <button
            onClick={() =>
              setFilters({
                type: "",
                resource: "",
                startDate: "",
                endDate: "",
              })
            }
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            Clear Filters
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Logs List */}
      {logs.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500">No audit logs found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="border border-gray-200 rounded-lg hover:shadow-md transition-all"
            >
              <button
                onClick={() =>
                  setExpandedLog(expandedLog === log.id ? null : log.id)
                }
                className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-gray-50"
              >
                <div className="flex items-center gap-4 flex-1">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${getTypeColor(
                      log.type,
                    )}`}
                  >
                    {log.type}
                  </span>

                  <div className="flex-1">
                    <p className="font-medium text-gray-900">
                      {log.resource} - {log.action}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {log.userId}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <ChevronDown
                  className={`w-5 h-5 text-gray-400 transition-transform ${
                    expandedLog === log.id ? "rotate-180" : ""
                  }`}
                />
              </button>

              {expandedLog === log.id && (
                <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 space-y-2">
                  {log.details && (
                    <div>
                      <p className="text-xs font-semibold text-gray-700 uppercase">
                        Details
                      </p>
                      <p className="text-sm text-gray-600 font-mono bg-white p-2 rounded border border-gray-200 mt-1">
                        {log.details}
                      </p>
                    </div>
                  )}

                  {log.changes && (
                    <div>
                      <p className="text-xs font-semibold text-gray-700 uppercase">
                        Changes
                      </p>
                      <pre className="text-sm text-gray-600 font-mono bg-white p-2 rounded border border-gray-200 mt-1 overflow-auto">
                        {JSON.stringify(log.changes, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 pt-4 border-t border-gray-200 text-xs text-gray-500">
        <p>
          Showing {logs.length} of {logs.length} logs
        </p>
      </div>
    </div>
  );
}
