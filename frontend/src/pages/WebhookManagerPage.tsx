import { useState, useEffect } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Copy,
  AlertCircle,
  Loader,
  RefreshCw,
  CheckCircle,
  Clock,
  Eye,
} from "lucide-react";
import { apiClient } from "@/services/api-client";

interface WebhookEvent {
  event: string;
  label: string;
  description: string;
}

interface WebhookDelivery {
  id: string;
  timestamp: string;
  status: "success" | "failed" | "pending";
  statusCode: number;
  responseTime: number;
}

interface Webhook {
  id: string;
  endpoint: string;
  events: string[];
  isActive: boolean;
  secret: string;
  lastDeliveryAt?: string;
  deliveryStatus: "success" | "failed" | "pending" | "never";
  createdAt: string;
}

const WEBHOOK_EVENTS: WebhookEvent[] = [
  {
    event: "batch.created",
    label: "Batch Created",
    description: "Triggered when a new batch is created",
  },
  {
    event: "batch.processing",
    label: "Batch Processing",
    description: "Triggered when batch processing starts",
  },
  {
    event: "batch.completed",
    label: "Batch Completed",
    description: "Triggered when batch processing completes",
  },
  {
    event: "batch.failed",
    label: "Batch Failed",
    description: "Triggered when batch processing fails",
  },
  {
    event: "payment.success",
    label: "Payment Success",
    description: "Triggered when a payment succeeds",
  },
  {
    event: "payment.failed",
    label: "Payment Failed",
    description: "Triggered when a payment fails",
  },
  {
    event: "payment.pending",
    label: "Payment Pending",
    description: "Triggered when payment is pending",
  },
  {
    event: "provider.health_check",
    label: "Provider Health Check",
    description: "Triggered after provider health check",
  },
];

export default function WebhookManagerPage() {
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDeliveries, setShowDeliveries] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    endpoint: "",
  });

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const fetchWebhooks = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiClient.get("/webhooks");
      const data = response.data;
      setWebhooks(data.webhooks || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const fetchDeliveries = async (webhookId: string) => {
    try {
      const response = await apiClient.get(`/webhooks/${webhookId}/deliveries`);
      const data = response.data;
      setDeliveries(data.deliveries || []);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const payload = {
        ...formData,
        events: selectedEvents,
      };

      if (editingId) {
        await apiClient.patch(`/webhooks/${editingId}`, payload);
      } else {
        await apiClient.post("/webhooks", payload);
      }

      await fetchWebhooks();
      resetForm();
      setShowModal(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this webhook?")) return;

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/webhooks/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to delete webhook");
      }

      await fetchWebhooks();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleTestWebhook = async (id: string) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/webhooks/${id}/test`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to test webhook");
      }

      alert("Test payload sent successfully");
    } catch (err) {
      alert(`Error: ${(err as Error).message}`);
    }
  };

  const regenerateSecret = async (id: string) => {
    if (!confirm("This will invalidate the current secret. Continue?")) return;

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/webhooks/${id}/secret`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to regenerate secret");
      }

      await fetchWebhooks();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleEdit = (webhook: Webhook) => {
    setFormData({
      endpoint: webhook.endpoint,
    });
    setSelectedEvents(webhook.events);
    setEditingId(webhook.id);
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({ endpoint: "" });
    setSelectedEvents([]);
    setEditingId(null);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied to clipboard!");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-50 to-teal-50/50 border-b border-teal-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-black text-gray-900 drop-shadow-sm">
                Webhooks
              </h1>
              <p className="mt-2 text-gray-600 font-medium">
                Receive real-time notifications for payment events
              </p>
            </div>
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white rounded-xl transition-all shadow-md hover:shadow-lg font-semibold"
            >
              <Plus className="w-5 h-5" />
              Add Webhook
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900 text-sm">Error</h3>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {webhooks.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-2xl bg-white shadow-sm">
            <div className="w-12 h-12 bg-gradient-to-br from-teal-100 to-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <RefreshCw className="w-6 h-6 text-teal-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No Webhooks Yet
            </h3>
            <p className="text-gray-600 mb-6">
              Create your first webhook to receive real-time event notifications
            </p>
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white rounded-xl transition-all shadow-md hover:shadow-lg font-semibold"
            >
              <Plus className="w-5 h-5" />
              Create Webhook
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {webhooks.map((webhook) => (
              <div
                key={webhook.id}
                className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 break-all">
                      {webhook.endpoint}
                    </h3>
                    <div className="flex items-center gap-2 mt-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          webhook.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {webhook.isActive ? "Active" : "Inactive"}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          webhook.deliveryStatus === "success"
                            ? "bg-green-100 text-green-800"
                            : webhook.deliveryStatus === "failed"
                              ? "bg-red-100 text-red-800"
                              : webhook.deliveryStatus === "pending"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {webhook.deliveryStatus === "success" && (
                          <>
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Delivered
                          </>
                        )}
                        {webhook.deliveryStatus === "failed" && (
                          <>
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Failed
                          </>
                        )}
                        {webhook.deliveryStatus === "pending" && (
                          <>
                            <Clock className="w-3 h-3 mr-1" />
                            Pending
                          </>
                        )}
                        {webhook.deliveryStatus === "never" && "Never"}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => {
                        setShowDeliveries(webhook.id);
                        fetchDeliveries(webhook.id);
                      }}
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                      title="View delivery history"
                    >
                      <Eye className="w-5 h-5 text-gray-600" />
                    </button>
                  </div>
                </div>

                {/* Events */}
                <div className="mb-4">
                  <p className="text-xs text-gray-600 uppercase tracking-wide mb-2">
                    Subscribed Events ({webhook.events.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {webhook.events.map((event) => (
                      <span
                        key={event}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800"
                      >
                        {WEBHOOK_EVENTS.find((e) => e.event === event)?.label ||
                          event}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Secret */}
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-600 uppercase tracking-wide mb-2">
                    Secret
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs text-gray-900 font-mono break-all">
                      {webhook.secret.substring(0, 16)}...
                    </code>
                    <button
                      onClick={() => copyToClipboard(webhook.secret)}
                      className="p-1 hover:bg-gray-200 rounded transition-colors flex-shrink-0"
                    >
                      <Copy className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handleTestWebhook(webhook.id)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Test
                  </button>
                  <button
                    onClick={() => handleEdit(webhook)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit
                  </button>
                  <button
                    onClick={() => regenerateSecret(webhook.id)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Regenerate Secret
                  </button>
                  <button
                    onClick={() => handleDelete(webhook.id)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-gray-200 sticky top-0 bg-white">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "Edit Webhook" : "Add Webhook"}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Endpoint */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Endpoint URL
                </label>
                <input
                  type="url"
                  value={formData.endpoint}
                  onChange={(e) =>
                    setFormData({ ...formData, endpoint: e.target.value })
                  }
                  placeholder="https://example.com/webhooks/payment"
                  className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
                <p className="text-gray-600 text-xs mt-2">
                  The URL where we'll send webhook events. Must be HTTPS.
                </p>
              </div>

              {/* Events */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Select Events
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {WEBHOOK_EVENTS.map((event) => (
                    <label
                      key={event.event}
                      className="flex items-start gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedEvents.includes(event.event)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedEvents([...selectedEvents, event.event]);
                          } else {
                            setSelectedEvents(
                              selectedEvents.filter((s) => s !== event.event),
                            );
                          }
                        }}
                        className="mt-1"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {event.label}
                        </p>
                        <p className="text-xs text-gray-600">
                          {event.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
                <p className="text-gray-600 text-xs mt-2">
                  {selectedEvents.length} event(s) selected
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedEvents.length === 0}
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium disabled:opacity-50"
                >
                  {editingId ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deliveries Modal */}
      {showDeliveries && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-gray-200 sticky top-0 bg-white flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                Delivery History
              </h2>
              <button
                onClick={() => setShowDeliveries(null)}
                className="text-gray-600 hover:text-gray-900"
              >
                ✕
              </button>
            </div>

            {deliveries.length === 0 ? (
              <div className="p-6 text-center text-gray-600">
                No deliveries yet
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {deliveries.map((delivery) => (
                  <div key={delivery.id} className="p-4 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {new Date(delivery.timestamp).toLocaleString()}
                        </p>
                        <p className="text-xs text-gray-600 mt-1">
                          Response time: {delivery.responseTime}ms
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          delivery.status === "success"
                            ? "bg-green-100 text-green-800"
                            : delivery.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {delivery.statusCode}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
