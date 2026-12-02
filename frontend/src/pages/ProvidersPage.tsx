import { useState, useEffect } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Activity,
  AlertCircle,
  CheckCircle,
  XCircle,
  RefreshCw,
  MoreVertical,
  Search,
} from "lucide-react";
import { apiClient } from "@/services/api-client";
import { PageHeader } from "@/components/PageShell";
import ProviderConfigModal from "@/components/ProviderConfigModal";

interface Provider {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  isDefault: boolean;
  apiUrl: string;
  healthStatus: string;
  lastHealthCheck: string;
  createdAt: string;
  updatedAt: string;
}

interface ProviderStats {
  providerId: string;
  providerName: string;
  stats: {
    last24Hours: {
      total: number;
      successful: number;
      failed: number;
      pending: number;
      successRate: number;
      totalAmount: number;
    };
    last7Days: { total: number };
    last30Days: { total: number };
    allTime: { total: number };
    reconciliation: {
      pending: number;
      matched: number;
      unmatched: number;
    };
  };
  health: {
    status: string;
    lastChecked: string;
  };
}

export default function ProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [stats, setStats] = useState<Map<string, ProviderStats>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(
    null,
  );
  const [showEditModal, setShowEditModal] = useState(false);

  // Fetch providers
  useEffect(() => {
    const fetchProviders = async () => {
      try {
        setLoading(true);
        const response = await apiClient.get("/admin/providers");
        const data = response.data;
        setProviders(data.data || []);

        // Fetch stats for each provider
        for (const provider of data.data || []) {
          try {
            const statsResponse = await apiClient.get(
              `/admin/providers/${provider.id}/stats`,
            );
            if (statsResponse.status === 200) {
              setStats((prev) =>
                new Map(prev).set(provider.id, statsResponse.data.data),
              );
            }
          } catch {
            // Skip stats error
          }
        }

        setError(null);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    };

    fetchProviders();
  }, []);

  const getHealthIcon = (status: string) => {
    switch (status) {
      case "HEALTHY":
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case "DEGRADED":
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case "DOWN":
      case "OFFLINE":
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Activity className="w-5 h-5 text-gray-400" />;
    }
  };

  const getHealthBadge = (status: string) => {
    const baseClasses =
      "px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-2 border";
    switch (status) {
      case "HEALTHY":
        return `${baseClasses} bg-gradient-to-r from-green-100 to-green-50 text-green-700 border-green-200`;
      case "DEGRADED":
        return `${baseClasses} bg-gradient-to-r from-amber-100 to-amber-50 text-amber-700 border-amber-200`;
      case "DOWN":
      case "OFFLINE":
        return `${baseClasses} bg-gradient-to-r from-red-100 to-red-50 text-red-700 border-red-200`;
      default:
        return `${baseClasses} bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border-gray-200`;
    }
  };

  const filteredProviders = providers.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.type.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-4 h-12 w-12 animate-spin text-primary-500" />
          <p className="text-slate-600">Loading providers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment providers"
        description="Manage and monitor the payment providers connected to your workspace."
        eyebrow="Operations"
        actions={
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-3 font-semibold text-white shadow-sm transition hover:from-primary-700 hover:to-primary-800"
          >
            <Plus className="h-5 w-5" />
            Add provider
          </button>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search providers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 transition focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
            <div>
              <h3 className="text-sm font-semibold text-red-900">Error</h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {filteredProviders.length === 0 ? (
          <div className="text-center py-12">
            <Activity className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600 text-lg">No providers found</p>
            <button
              onClick={() => setShowAddModal(true)}
              className="mt-4 text-primary-600 hover:text-primary-700 font-medium"
            >
              Add your first provider →
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProviders.map((provider) => {
              const providerStats = stats.get(provider.id);
              return (
                <div
                  key={provider.id}
                  className="bg-white border border-gray-200 rounded-lg hover:shadow-lg transition-shadow overflow-hidden"
                >
                  {/* Header */}
                  <div className="bg-gradient-to-r from-primary-50 to-primary-100 p-4 flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">
                        {provider.name}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {provider.type}
                      </p>
                    </div>
                    <button className="text-gray-400 hover:text-gray-600">
                      <MoreVertical className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Status */}
                  <div className="p-4 border-b border-gray-200">
                    <div className={getHealthBadge(provider.healthStatus)}>
                      {getHealthIcon(provider.healthStatus)}
                      {provider.healthStatus}
                    </div>
                    {provider.isDefault && (
                      <div className="mt-2 inline-block px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                        Default Provider
                      </div>
                    )}
                  </div>

                  {/* Stats */}
                  {providerStats ? (
                    <div className="p-4 bg-gray-50 grid grid-cols-2 gap-4 text-sm border-b border-gray-200">
                      <div>
                        <p className="text-gray-600">Success Rate</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {(
                            providerStats.stats?.last24Hours?.successRate || 0
                          ).toFixed(1)}
                          %
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600">Transactions</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {providerStats.stats?.last24Hours?.total || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600">Volume</p>
                        <p className="text-lg font-semibold text-gray-900">
                          MWK{" "}
                          {(
                            (providerStats.stats?.last24Hours?.totalAmount ??
                              0) / 1000000
                          ).toFixed(1)}
                          M
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600">Failed</p>
                        <p className="text-lg font-semibold text-red-600">
                          {providerStats.stats?.last24Hours?.failed || 0}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-gray-50 text-center text-gray-500 text-sm border-b border-gray-200">
                      No transaction data
                    </div>
                  )}

                  {/* Actions */}
                  <div className="p-4 flex gap-2">
                    <button
                      onClick={() => {
                        setSelectedProvider(provider);
                        setShowEditModal(true);
                      }}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                      Edit
                    </button>
                    <button className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                      <Activity className="w-4 h-4" />
                      View Health
                    </button>
                    <button
                      onClick={async () => {
                        if (provider.isDefault) {
                          setError(
                            "Cannot delete the default provider. Set another provider as default first.",
                          );
                          return;
                        }
                        if (
                          window.confirm(
                            `Delete provider "${provider.name}"? This cannot be undone.`,
                          )
                        ) {
                          try {
                            await apiClient.delete(
                              `/admin/providers/${provider.id}`,
                            );
                            setProviders((prev) =>
                              prev.filter((p) => p.id !== provider.id),
                            );
                            setStats((prev) => {
                              const newStats = new Map(prev);
                              newStats.delete(provider.id);
                              return newStats;
                            });
                          } catch (err) {
                            setError(
                              (err as any).response?.data?.message ||
                                (err as Error).message,
                            );
                          }
                        }
                      }}
                      disabled={provider.isDefault}
                      className={`px-3 py-2 border rounded-lg transition-colors ${
                        provider.isDefault
                          ? "text-gray-400 border-gray-200 cursor-not-allowed"
                          : "text-red-600 border-red-200 hover:bg-red-50"
                      }`}
                      title={
                        provider.isDefault
                          ? "Cannot delete default provider"
                          : "Delete provider"
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || showEditModal) && (
        <ProviderConfigModal
          provider={selectedProvider}
          isOpen={showAddModal || showEditModal}
          onClose={() => {
            setShowAddModal(false);
            setShowEditModal(false);
            setSelectedProvider(null);
          }}
          onSave={async (data) => {
            try {
              if (showEditModal && selectedProvider) {
                // Update existing provider
                await apiClient.patch(
                  `/admin/providers/${selectedProvider.id}`,
                  data,
                );
              } else {
                // Create new provider
                await apiClient.post("/admin/providers", data);
              }
              // Refresh providers list
              const response = await apiClient.get("/admin/providers");
              setProviders(response.data.data || []);
              setShowAddModal(false);
              setShowEditModal(false);
              setSelectedProvider(null);
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        />
      )}
    </div>
  );
}
