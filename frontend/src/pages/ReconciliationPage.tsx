import { useEffect, useState, useRef } from "react";
import { CheckCircle2, Upload, AlertTriangle, BarChart3 } from "lucide-react";
import { apiClient } from "@/services/api-client";
import { PageHeader, EmptyState } from "@/components/PageShell";

export default function ReconciliationPage() {
  const [discrepancies, setDiscrepancies] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const [resolving, setResolving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stats, setStats] = useState<{
    totalStatements: number;
    matched: number;
    unmatched: number;
    totalAmount: number;
    matchedAmount: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [discData, statsData] = await Promise.all([
        apiClient.getUnresolvedDiscrepancies(),
        apiClient.getReconciliationStats(),
      ]);
      setDiscrepancies(discData.discrepancies || discData || []);
      setStats(statsData);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");
    try {
      await apiClient.importStatement(file);
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to import statement");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleMatch = async (statementId: string) => {
    if (!selectedId) return;
    setResolving(true);
    setError("");
    try {
      await apiClient.manualMatchStatement(statementId, selectedId);
      setSelectedId(null);
      setResolveNotes("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to match statement");
    } finally {
      setResolving(false);
    }
  };

  const handleResolve = async () => {
    if (!selectedId) return;

    setResolving(true);
    setError("");
    try {
      await apiClient.resolveDiscrepancy(selectedId, resolveNotes);
      setSelectedId(null);
      setResolveNotes("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to resolve discrepancy");
    } finally {
      setResolving(false);
    }
  };

  const selected = discrepancies.find(
    (d) => d.id === selectedId || d.matchedPaymentId === selectedId,
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Reconciliation"
        description="Import provider statements, match payments, and resolve discrepancies."
        eyebrow="Operations"
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl shadow-sm text-sm sm:mb-6">
            {error}
          </div>
        )}

        {/* Stats Bar */}
        {stats && (
          <div className="stat-grid-responsive mb-4 sm:mb-6">
            <div className="bg-blue-50 rounded-xl p-3 border border-blue-100 sm:p-4">
              <div className="text-xs text-blue-600 font-medium sm:text-sm">Total Statements</div>
              <div className="text-xl font-bold text-blue-900 sm:text-2xl">{stats.totalStatements}</div>
            </div>
            <div className="bg-green-50 rounded-xl p-3 border border-green-100 sm:p-4">
              <div className="text-xs text-green-600 font-medium sm:text-sm">Matched</div>
              <div className="text-xl font-bold text-green-900 sm:text-2xl">{stats.matched}</div>
            </div>
            <div className="bg-amber-50 rounded-xl p-3 border border-amber-100 sm:p-4">
              <div className="text-xs text-amber-600 font-medium sm:text-sm">Unmatched</div>
              <div className="text-xl font-bold text-amber-900 sm:text-2xl">{stats.unmatched}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 sm:p-4">
              <div className="text-xs text-slate-600 font-medium sm:text-sm">Match Rate</div>
              <div className="text-xl font-bold text-slate-900 sm:text-2xl">
                {stats.totalStatements > 0
                  ? Math.round((stats.matched / stats.totalStatements) * 100)
                  : 0}
                %
              </div>
            </div>
          </div>
        )}

        {/* CSV Upload */}
        <div className="mb-4 p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 sm:mb-6 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Upload className="w-5 h-5 text-slate-500 hidden sm:block" />
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-700">Import Provider Statement CSV</p>
              <p className="text-xs text-slate-500">Airtel Money format: Date, Phone, Amount, Reference, Status</p>
            </div>
            <label className="cursor-pointer">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleUpload}
                className="hidden"
              />
              <span className="inline-flex w-full items-center justify-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition sm:w-auto">
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Importing...
                  </>
                ) : (
                  "Choose CSV File"
                )}
              </span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Discrepancies List */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-200">
              <div className="p-4 border-b bg-gray-50 border-gray-200 sm:p-6">
                <h2 className="text-lg font-semibold text-gray-900">
                  Unresolved Discrepancies
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  {discrepancies.length} item
                  {discrepancies.length !== 1 ? "s" : ""} awaiting resolution
                </p>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
                </div>
              ) : discrepancies.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="All statements matched"
                  description="New unmatched statements will appear here after importing a CSV."
                />
              ) : (
                <>
                  {/* Mobile card view */}
                  <div className="sm:hidden">
                    <div className="mobile-card-list p-3">
                      {discrepancies.map((disc) => (
                        <div
                          key={disc.id}
                          className={`rounded-xl border p-3 shadow-sm cursor-pointer transition ${
                            selectedId === disc.id
                              ? "border-primary-300 bg-primary-50"
                              : "border-gray-200 bg-white"
                          }`}
                          onClick={() => setSelectedId(disc.id)}
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <span className="font-medium text-gray-900">
                              {disc.phoneNumber}
                            </span>
                            <span className="shrink-0 px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                              {disc.provider}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-gray-400 text-xs">Amount</span>
                              <p className="text-gray-700 font-medium">{Number(disc.amount).toLocaleString()} MWK</p>
                            </div>
                            <div>
                              <span className="text-gray-400 text-xs">Date</span>
                              <p className="text-gray-700">{new Date(disc.transactionDate).toLocaleDateString()}</p>
                            </div>
                          </div>
                          {disc.reference && (
                            <div className="mt-2 text-xs text-gray-500">
                              Ref: {disc.reference}
                            </div>
                          )}
                          <div className="mt-3">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(disc.id);
                              }}
                              className="w-full text-center text-primary-600 hover:text-primary-700 font-medium text-sm transition py-2 border border-primary-200 rounded-lg hover:bg-primary-50"
                            >
                              Review
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Desktop table view */}
                  <div className="table-responsive hidden sm:block">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100 border-b">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Phone
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Amount
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Date
                          </th>
                          <th className="hidden md:table-cell px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Reference
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Provider
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700 sm:px-6">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {discrepancies.map((disc) => (
                          <tr
                            key={disc.id}
                            className={`border-b hover:bg-gray-50 transition cursor-pointer ${
                              selectedId === disc.id ? "bg-primary-50" : ""
                            }`}
                            onClick={() => setSelectedId(disc.id)}
                          >
                            <td className="px-4 py-4 text-gray-700 font-medium sm:px-6">
                              {disc.phoneNumber}
                            </td>
                            <td className="px-4 py-4 text-gray-700 sm:px-6">
                              {Number(disc.amount).toLocaleString()} MWK
                            </td>
                            <td className="px-4 py-4 text-gray-700 sm:px-6">
                              {new Date(disc.transactionDate).toLocaleDateString()}
                            </td>
                            <td className="hidden md:table-cell px-4 py-4 text-gray-600 text-xs sm:px-6">
                              {disc.reference || "—"}
                            </td>
                            <td className="px-4 py-4 sm:px-6">
                              <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                                {disc.provider}
                              </span>
                            </td>
                            <td className="px-4 py-4 sm:px-6">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(disc.id);
                                }}
                                className="text-primary-600 hover:text-primary-700 font-medium transition"
                              >
                                Review
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Detail / Match Panel */}
          <div>
            {selected ? (
              <div className="bg-white rounded-2xl shadow-sm p-4 sticky top-6 border border-gray-200 sm:p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Statement Details
                </h3>

                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-gray-700">
                      Phone Number
                    </p>
                    <p className="text-lg font-semibold text-primary-600">
                      {selected.phoneNumber}
                    </p>
                  </div>

                  <div className="bg-gradient-to-br from-slate-50 to-slate-50/50 p-4 rounded-xl space-y-2 border border-slate-200">
                    <div>
                      <p className="text-xs text-slate-600 font-semibold uppercase">
                        Statement Amount
                      </p>
                      <p className="font-semibold text-gray-900">
                        {Number(selected.amount).toLocaleString()} MWK
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Date</p>
                      <p className="font-semibold text-gray-900">
                        {new Date(selected.transactionDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Reference</p>
                      <p className="font-semibold text-gray-900">
                        {selected.reference || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-600">Provider</p>
                      <p className="font-semibold text-gray-900">
                        {selected.provider}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Resolution Notes
                    </label>
                    <textarea
                      value={resolveNotes}
                      onChange={(e) => setResolveNotes(e.target.value)}
                      placeholder="Explain how this discrepancy was resolved..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      rows={3}
                    />
                  </div>

                  <button
                    onClick={handleResolve}
                    disabled={resolving || !resolveNotes.trim()}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition"
                  >
                    {resolving ? "Resolving..." : "Mark as Resolved"}
                  </button>

                  <button
                    onClick={() => {
                      setSelectedId(null);
                      setResolveNotes("");
                    }}
                    className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 py-2 rounded-lg font-medium transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-slate-600">
                <AlertTriangle className="w-8 h-8 mx-auto mb-3 text-slate-400" />
                <p className="font-medium">Select an unmatched statement</p>
                <p className="mt-2 text-sm">
                  Review details and resolve discrepancies here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
