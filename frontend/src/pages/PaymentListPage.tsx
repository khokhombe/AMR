import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient } from "@/services/api-client";
import { SearchX, WalletCards } from "lucide-react";
import SMSStatusBadge from "@/components/SMSStatusBadge";

export default function PaymentListPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();

  const [payments, setPayments] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [filteredPayments, setFilteredPayments] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      if (batchId) {
        // Load payments for specific batch
        console.log("[PaymentListPage] Loading payments for batchId:", batchId);
        const response = await apiClient.getBatchPayments(batchId);
        console.log(
          "[PaymentListPage] Payments loaded successfully:",
          response,
        );
        setPayments(response.payments || []);
      } else {
        // Load all batches and their payments
        console.log("[PaymentListPage] Loading all payments across batches");
        const batchesResponse = await apiClient.listBatches();
        const allBatches = batchesResponse.batches || [];
        setBatches(allBatches);

        // Fetch payments for each batch
        const allPayments: any[] = [];
        for (const batch of allBatches) {
          try {
            const paymentResponse = await apiClient.getBatchPayments(batch.id);
            allPayments.push(
              ...(paymentResponse.payments || []).map((p: any) => ({
                ...p,
                batchId: batch.id,
                batchName: batch.name,
              })),
            );
          } catch (err) {
            console.error(
              "[PaymentListPage] Error loading payments for batch",
              batch.id,
              err,
            );
          }
        }
        setPayments(allPayments);
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message || "Failed to load payments";
      console.error("[PaymentListPage] Error loading payments:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
        batchId,
      });
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  // Filter payments based on selected batch and status
  useEffect(() => {
    let filtered = payments;
    if (selectedBatch !== "all") {
      filtered = filtered.filter((p) => p.batchId === selectedBatch);
    }
    if (selectedStatus !== "all") {
      filtered = filtered.filter((p) => p.status === selectedStatus);
    }
    setFilteredPayments(filtered);
  }, [payments, selectedBatch, selectedStatus]);

  const handleProcessBatch = async () => {
    setProcessing(true);
    setError("");
    try {
      console.log("[PaymentListPage] Processing batch:", batchId);
      await apiClient.processBatch(batchId!);
      console.log("[PaymentListPage] Batch processed successfully");
      loadPayments();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message || "Failed to process batch";
      console.error("[PaymentListPage] Error processing batch:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
        batchId,
      });
      setError(errorMessage);
    } finally {
      setProcessing(false);
    }
  };

  // const handleConfirm = async (paymentId: string) => {
  //   setError("");
  //   try {
  //     await apiClient.confirmPayment(paymentId);
  //     loadPayments();
  //   } catch (err: any) {
  //     setError(err.response?.data?.message || "Failed to confirm payment");
  //   }
  // };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING:
        "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200",
      SENT: "bg-gradient-to-r from-blue-100 to-blue-50 text-blue-700 border border-blue-200",
      CONFIRMED:
        "bg-gradient-to-r from-green-100 to-green-50 text-green-700 border border-green-200",
      FAILED:
        "bg-gradient-to-r from-red-100 to-red-50 text-red-700 border border-red-200",
    };
    return (
      colors[status] ||
      "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Review payment status, batch activity, and exceptions in one view."
        eyebrow="Operations"
        actions={
          batchId ? (
            <button
              onClick={handleProcessBatch}
              disabled={processing}
              className="rounded-xl bg-green-600 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {processing ? "Processing..." : "Process Batch"}
            </button>
          ) : null
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl shadow-sm">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : !batchId && payments.length === 0 ? (
          <EmptyState
            icon={WalletCards}
            title="No payments yet"
            description="Create and process a batch to generate your first payment records."
            action={
              <button
                onClick={() => navigate("/batches")}
                className="rounded-xl bg-primary-600 px-4 py-2 font-semibold text-white transition hover:bg-primary-700"
              >
                Go to Batches
              </button>
            }
          />
        ) : (
          <div className="space-y-6">
            {!batchId && (
              <div className="bg-white rounded-lg shadow p-4 flex gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Filter by Batch
                  </label>
                  <select
                    value={selectedBatch}
                    onChange={(e) => setSelectedBatch(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary-500"
                  >
                    <option value="all">All Batches</option>
                    {batches.map((batch) => (
                      <option key={batch.id} value={batch.id}>
                        {batch.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Filter by Status
                  </label>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-primary-500"
                  >
                    <option value="all">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="SENT">Sent</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="FAILED">Failed</option>
                  </select>
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {filteredPayments.length === 0 && !batchId ? (
                <EmptyState
                  icon={SearchX}
                  title="No payments match your filters"
                  description="Try adjusting the batch or status filter to broaden the view."
                />
              ) : filteredPayments.length === 0 ? (
                <EmptyState
                  icon={WalletCards}
                  title="No payments yet"
                  description="Process the batch to start generating payment records."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 border-b">
                      <tr>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          #
                        </th>
                        {!batchId && (
                          <th className="px-6 py-3 text-left font-semibold text-gray-700">
                            Batch
                          </th>
                        )}
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          Phone
                        </th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          Amount
                        </th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          SMS Status
                        </th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          Transaction ID
                        </th>
                        <th className="px-6 py-3 text-left font-semibold text-gray-700">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayments.map((payment, index) => (
                        <tr
                          key={payment.id}
                          onClick={() => navigate(`/payments/${payment.id}`)}
                          className="border-b hover:bg-blue-50 transition cursor-pointer"
                        >
                          <td className="px-6 py-4 text-gray-700">
                            {index + 1}
                          </td>
                          {!batchId && (
                            <td className="px-6 py-4 text-gray-700 text-sm">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/batches/${payment.batchId}`);
                                }}
                                className="text-primary-600 hover:text-primary-700 font-medium"
                              >
                                {payment.batchName}
                              </button>
                            </td>
                          )}
                          <td className="px-6 py-4 text-gray-700">
                            {payment.phoneNumber}
                          </td>
                          <td className="px-6 py-4 text-gray-700">
                            {Number(payment.amount).toFixed(2)} MWK
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(payment.status)}`}
                            >
                              {payment.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {payment.smsLogs && payment.smsLogs.length > 0 ? (
                              <SMSStatusBadge
                                status={payment.smsLogs[0].status as any}
                                direction={payment.smsLogs[0].direction}
                                showLabel={true}
                              />
                            ) : (
                              <span className="text-xs text-gray-500">
                                No SMS
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-gray-700 font-mono text-xs">
                            {payment.transactionId || "N/A"}
                          </td>
                          <td className="px-6 py-4">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/payments/${payment.id}`);
                              }}
                              className="text-primary-600 hover:text-primary-700 font-medium transition"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
