/**
 * Settings → Providers Management Page
 * Admin interface for installing, configuring, and managing payment providers
 * Provides provider-agnostic platform management
 */

import { useEffect, useState } from "react";
import {
  Plus,
  Settings as SettingsIcon,
  Power,
  Trash2,
  Check,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { apiClient } from "@/services/api-client";

interface ProviderStatus {
  providerId: string;
  name: string;
  type: string;
  status: "HEALTHY" | "DEGRADED" | "OFFLINE";
  lastCheck: string;
}

interface ProviderConfig {
  id: string;
  type: string;
  name: string;
  enabled: boolean;
  isDefault: boolean;
  apiUrl: string;
  webhookUrl?: string;
  logoUrl?: string;
  description?: string;
  supportedCountries?: string[];
  healthStatus?: string;
  lastHealthCheck?: string;
}

interface ProviderForm {
  type: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  merchantId: string;
  webhookSecret?: string;
  webhookUrl?: string;
}

const PROVIDER_TYPES = [
  {
    value: "AIRTEL_MONEY",
    label: "Airtel Money",
    icon: "📱",
    countries: ["MW"],
  },
  {
    value: "TNM_MPAMBA",
    label: "TNM Mpamba",
    icon: "📱",
    countries: ["TZ"],
  },
  {
    value: "BANK_AGGREGATOR",
    label: "Bank Aggregator",
    icon: "🏦",
    countries: ["MW", "TZ", "ZM"],
  },
  {
    value: "USSD_GATEWAY",
    label: "USSD Gateway",
    icon: "☎️",
    countries: ["MW", "TZ", "ZM", "KE"],
  },
];

export default function SettingsProvidersPage() {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [healthStatuses, setHealthStatuses] = useState<
    Record<string, ProviderStatus>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, boolean>>({});

  const [form, setForm] = useState<ProviderForm>({
    type: "AIRTEL_MONEY",
    name: "",
    baseUrl: "",
    apiKey: "",
    merchantId: "",
  });

  // Load providers on mount
  useEffect(() => {
    loadProviders();
  }, []);

  const loadProviders = async () => {
    try {
      setLoading(true);
      console.log("[SettingsProviders] Loading providers...");
      const response = await apiClient.get("/admin/providers");
      console.log("[SettingsProviders] Providers loaded:", response);
      setProviders(response.data?.data || []);
      fetchHealthStatuses();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to load providers");
      console.error("[SettingsProviders] Error loading providers:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
      });
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const fetchHealthStatuses = async () => {
    try {
      console.log("[SettingsProviders] Fetching health statuses...");
      const response = await apiClient.get("/admin/providers/health");
      console.log("[SettingsProviders] Health statuses:", response);
      const statuses: Record<string, ProviderStatus> = {};
      const data = response.data?.data || response || [];
      data.forEach((status: ProviderStatus) => {
        statuses[status.providerId] = status;
      });
      setHealthStatuses(statuses);
    } catch (error: any) {
      console.error("[SettingsProviders] Failed to fetch health statuses:", {
        message: error.response?.data?.message || error.message,
        status: error.response?.status,
        error,
      });
    }
  };

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      console.log("[SettingsProviders] Adding provider:", form);
      const response = await apiClient.post("/admin/providers", {
        type: form.type,
        name: form.name,
        apiUrl: form.baseUrl,
        credentials: {
          apiKey: form.apiKey,
          merchantId: form.merchantId,
        },
        webhookUrl: form.webhookUrl,
        webhookSecret: form.webhookSecret,
      });

      console.log("[SettingsProviders] Provider added successfully:", response);
      setProviders([...providers, response.data?.data || response]);
      setForm({
        type: "AIRTEL_MONEY",
        name: "",
        baseUrl: "",
        apiKey: "",
        merchantId: "",
      });
      setShowAddForm(false);
      setSuccess("Provider added successfully!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to add provider");
      console.error("[SettingsProviders] Error adding provider:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
      });
      setError(errorMessage);
    }
  };

  const handleTestCredentials = async (providerId: string | undefined) => {
    if (!providerId) {
      setError("Provider ID is missing");
      return;
    }
    setTesting(providerId);
    try {
      console.log(
        "[SettingsProviders] Testing credentials for provider:",
        providerId,
      );
      const response = await apiClient.post(
        `/admin/providers/${providerId}/test`,
        {},
      );

      console.log("[SettingsProviders] Test result:", response);
      const isValid = response.data?.valid || response.valid || false;
      setTestResults({
        ...testResults,
        [providerId]: isValid,
      });

      if (isValid) {
        setSuccess("Provider credentials are valid!");
      } else {
        setError("Provider credentials are invalid");
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to test credentials");
      console.error("[SettingsProviders] Error testing credentials:", {
        message: errorMessage,
        status: err.response?.status,
        error: err,
        providerId,
      });
      setError(errorMessage);
    } finally {
      setTesting(null);
      setTimeout(() => {
        setSuccess("");
        setError("");
      }, 3000);
    }
  };

  const handleToggleProvider = async (providerId: string, enabled: boolean) => {
    try {
      const response = await apiClient.patch(`/admin/providers/${providerId}`, {
        enabled: !enabled,
      });

      setProviders(
        providers.map((p) => (p.id === providerId ? response.data.data : p)),
      );

      setSuccess(`Provider ${!enabled ? "enabled" : "disabled"} successfully!`);
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update provider",
      );
    }
  };

  const handleSetDefault = async (providerId: string) => {
    try {
      await apiClient.patch(`/admin/providers/${providerId}`, {
        isDefault: true,
      });

      setProviders(
        providers.map((p) => ({
          ...p,
          isDefault: p.id === providerId,
        })),
      );

      setSuccess("Default provider updated!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to set default provider",
      );
    }
  };

  const handleDeleteProvider = async (providerId: string) => {
    const provider = providers.find((p) => p.id === providerId);

    if (provider?.isDefault) {
      setError(
        "Cannot delete the default provider. Set another provider as default first.",
      );
      return;
    }

    if (!window.confirm("Are you sure you want to delete this provider?")) {
      return;
    }

    try {
      await apiClient.delete(`/admin/providers/${providerId}`);
      setProviders(providers.filter((p) => p.id !== providerId));
      setSuccess("Provider deleted successfully!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(
        (err as any).response?.data?.message ||
          (err instanceof Error ? err.message : "Failed to delete provider"),
      );
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "HEALTHY":
        return (
          <CheckCircle2
            className="w-4 h-4 text-green-600"
            aria-label="Healthy"
          />
        );
      case "DEGRADED":
        return (
          <AlertCircle
            className="w-4 h-4 text-yellow-600"
            aria-label="Degraded"
          />
        );
      case "OFFLINE":
        return (
          <XCircle className="w-4 h-4 text-red-600" aria-label="Offline" />
        );
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getProviderTypeLabel = (type: string) => {
    return PROVIDER_TYPES.find((pt) => pt.value === type)?.label || type;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Providers</h1>
          <p className="text-gray-600 mt-2">
            Manage payment providers and integrations for MMR platform
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-700 text-white rounded-lg hover:bg-primary-800 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Provider
        </button>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
          <Check className="w-5 h-5 text-green-600" />
          <p className="text-green-800">{success}</p>
        </div>
      )}

      {/* Add Provider Form */}
      {showAddForm && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Add New Provider
          </h2>

          <form onSubmit={handleAddProvider} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Provider Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Provider Type *
                </label>
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      type: e.target.value,
                      name: "",
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  {PROVIDER_TYPES.map((pt) => (
                    <option key={pt.value} value={pt.value}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Provider Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Airtel Money Malawi"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Base URL */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  API Base URL *
                </label>
                <input
                  type="url"
                  value={form.baseUrl}
                  onChange={(e) =>
                    setForm({ ...form, baseUrl: e.target.value })
                  }
                  placeholder="https://api.provider.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* API Key */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  API Key *
                </label>
                <input
                  type="password"
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder="Your API key"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Merchant ID */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Merchant ID *
                </label>
                <input
                  type="text"
                  value={form.merchantId}
                  onChange={(e) =>
                    setForm({ ...form, merchantId: e.target.value })
                  }
                  placeholder="Your merchant ID"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {/* Webhook URL */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Webhook URL (optional)
                </label>
                <input
                  type="url"
                  value={form.webhookUrl || ""}
                  onChange={(e) =>
                    setForm({ ...form, webhookUrl: e.target.value })
                  }
                  placeholder="https://yourdomain.com/webhooks/provider"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              {/* Webhook Secret */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Webhook Secret (optional)
                </label>
                <input
                  type="password"
                  value={form.webhookSecret || ""}
                  onChange={(e) =>
                    setForm({ ...form, webhookSecret: e.target.value })
                  }
                  placeholder="Secret for webhook signature validation"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-4">
              <button
                type="submit"
                className="px-4 py-2 bg-primary-700 text-white rounded-lg hover:bg-primary-800 transition-colors"
              >
                Add Provider
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Providers List */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="text-center py-8 text-gray-500">
            Loading providers...
          </div>
        ) : providers.length === 0 ? (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 font-medium">No providers configured</p>
            <p className="text-sm text-gray-500 mt-1">
              Add your first payment provider to get started
            </p>
          </div>
        ) : (
          providers.map((provider) => {
            const healthStatus = healthStatuses[provider.id];
            const isTestingThisProvider = testing === provider.id;

            return (
              <div
                key={provider.id}
                className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {provider.name}
                      </h3>
                      {provider.isDefault && (
                        <span className="px-2 py-1 bg-primary-100 text-primary-700 text-xs font-medium rounded-full">
                          Default
                        </span>
                      )}
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          provider.enabled
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {provider.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      Type: {getProviderTypeLabel(provider.type)}
                    </p>
                    {provider.description && (
                      <p className="text-sm text-gray-600 mt-2">
                        {provider.description}
                      </p>
                    )}
                  </div>

                  {/* Health Status */}
                  <div className="text-right">
                    <div className="flex items-center gap-2 justify-end mb-2">
                      {healthStatus && getStatusIcon(healthStatus.status)}
                      <span className="text-sm font-medium text-gray-700">
                        {healthStatus?.status || "Unknown"}
                      </span>
                    </div>
                    {healthStatus?.lastCheck && (
                      <p className="text-xs text-gray-500">
                        Last checked:{" "}
                        {new Date(healthStatus.lastCheck).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                {/* Provider Details */}
                <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                  <div>
                    <p className="text-gray-600">API URL</p>
                    <p className="font-mono text-xs text-gray-800 break-all">
                      {provider.apiUrl}
                    </p>
                  </div>
                  {provider.webhookUrl && (
                    <div>
                      <p className="text-gray-600">Webhook URL</p>
                      <p className="font-mono text-xs text-gray-800 break-all">
                        {provider.webhookUrl}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handleTestCredentials(provider.id)}
                    disabled={isTestingThisProvider}
                    className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    {isTestingThisProvider ? "Testing..." : "Test Credentials"}
                  </button>

                  <button
                    onClick={() =>
                      handleToggleProvider(provider.id, provider.enabled)
                    }
                    className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-50 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <Power className="w-4 h-4" />
                    {provider.enabled ? "Disable" : "Enable"}
                  </button>

                  {!provider.isDefault && (
                    <button
                      onClick={() => handleSetDefault(provider.id)}
                      className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-50 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Set as Default
                    </button>
                  )}

                  <button
                    onClick={() => handleDeleteProvider(provider.id)}
                    disabled={provider.isDefault}
                    className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ml-auto ${
                      provider.isDefault
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-red-50 text-red-700 hover:bg-red-100"
                    }`}
                    title={
                      provider.isDefault
                        ? "Cannot delete default provider"
                        : "Delete provider"
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>

                {testResults[provider.id] !== undefined && (
                  <div
                    className={`mt-4 p-3 rounded-lg text-sm ${
                      testResults[provider.id]
                        ? "bg-green-50 text-green-700 border border-green-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    {testResults[provider.id]
                      ? "✓ Credentials valid - provider is reachable"
                      : "✗ Credentials invalid or provider unreachable"}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
