import React, { useState } from "react";
import {
  useWhiteLabelSettings,
  useUpdateWhiteLabelSettings,
  useCreateWhiteLabelSettings,
  useDeleteWhiteLabelSettings,
  useVerifyCustomDomain,
} from "@/hooks/useWhiteLabel";
import {
  AlertCircle,
  CheckCircle,
  Settings,
  Trash2,
  RefreshCw,
} from "lucide-react";

/**
 * White-Label Settings Admin Component
 * Allows admins to customize branding, domain, and company information
 *
 * Week 4: Multi-Tenancy Hardening
 */

export const WhiteLabelAdmin: React.FC = () => {
  const {
    settings,
    isLoading: isLoadingSettings,
    refetch,
  } = useWhiteLabelSettings();
  const {
    update,
    isLoading: isUpdating,
    error: updateError,
  } = useUpdateWhiteLabelSettings();
  const {
    create,
    isLoading: isCreating,
    error: createError,
  } = useCreateWhiteLabelSettings();
  const { deleteSettings, isLoading: isDeleting } =
    useDeleteWhiteLabelSettings();
  const { verify, isLoading: isVerifying } = useVerifyCustomDomain();

  const [formData, setFormData] = useState({
    companyName: settings?.companyName || "",
    companyDescription: settings?.companyDescription || "",
    logoUrl: settings?.logoUrl || "",
    faviconUrl: settings?.faviconUrl || "",
    primaryColor: settings?.primaryColor || "#0066cc",
    secondaryColor: settings?.secondaryColor || "#f0f0f0",
    accentColor: settings?.accentColor || "#00cc00",
    customDomain: settings?.customDomain || "",
    supportEmailAddress: settings?.supportEmailAddress || "",
    senderEmailName: settings?.senderEmailName || "Mobile Money Operations",
    senderEmailAddress: settings?.senderEmailAddress || "",
    hideMMOPBranding: settings?.hideMMOPBranding || false,
    customFooterText: settings?.customFooterText || "",
    customCss: settings?.customCss || "",
  });

  const [activeTab, setActiveTab] = useState<
    "branding" | "domain" | "email" | "css"
  >("branding");
  const [successMessage, setSuccessMessage] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.currentTarget;
    setFormData((prev) => ({
      ...prev,
      [name]:
        type === "checkbox"
          ? (e.currentTarget as HTMLInputElement).checked
          : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");

    try {
      if (settings) {
        await update(formData);
        setSuccessMessage("Settings updated successfully!");
      } else {
        await create(formData);
        setSuccessMessage("Settings created successfully!");
        refetch();
      }

      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (error) {
      // Error is handled by the hooks
    }
  };

  const handleVerifyDomain = async () => {
    try {
      const result = await verify();
      if (result.verified) {
        setSuccessMessage("Domain verified successfully!");
        setTimeout(() => setSuccessMessage(""), 3000);
        refetch();
      }
    } catch (error) {
      // Error is handled
    }
  };

  const handleDelete = async () => {
    if (window.confirm("Are you sure? This will revert to default settings.")) {
      try {
        await deleteSettings();
        setSuccessMessage("Settings deleted and reverted to defaults");
        setTimeout(() => setSuccessMessage(""), 3000);
        refetch();
      } catch (error) {
        // Error is handled
      }
    }
  };

  const handleRefresh = () => {
    refetch();
  };

  if (isLoadingSettings) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-gray-500">Loading white-label settings...</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            White-Label Settings
          </h1>
          <p className="text-gray-500 mt-2">
            Customize your platform's branding and appearance
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="p-2 hover:bg-gray-100 rounded-lg transition"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <span className="text-green-700">{successMessage}</span>
        </div>
      )}

      {updateError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-700">{updateError}</span>
        </div>
      )}

      {createError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-700">{createError}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {(["branding", "domain", "email", "css"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium transition ${
              activeTab === tab
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Branding Tab */}
        {activeTab === "branding" && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Company Name
              </label>
              <input
                type="text"
                name="companyName"
                value={formData.companyName}
                onChange={handleChange}
                placeholder="Your Company Name"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Company Description
              </label>
              <textarea
                name="companyDescription"
                value={formData.companyDescription}
                onChange={handleChange}
                placeholder="Brief description of your company"
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Logo URL
              </label>
              <input
                type="url"
                name="logoUrl"
                value={formData.logoUrl}
                onChange={handleChange}
                placeholder="https://example.com/logo.png"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              {formData.logoUrl && (
                <img
                  src={formData.logoUrl}
                  alt="Logo preview"
                  className="mt-2 h-12"
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Favicon URL
              </label>
              <input
                type="url"
                name="faviconUrl"
                value={formData.faviconUrl}
                onChange={handleChange}
                placeholder="https://example.com/favicon.ico"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primary Color
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    name="primaryColor"
                    value={formData.primaryColor}
                    onChange={handleChange}
                    className="w-12 h-10 border rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.primaryColor}
                    onChange={handleChange}
                    name="primaryColor"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Secondary Color
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    name="secondaryColor"
                    value={formData.secondaryColor}
                    onChange={handleChange}
                    className="w-12 h-10 border rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.secondaryColor}
                    onChange={handleChange}
                    name="secondaryColor"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Accent Color
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    name="accentColor"
                    value={formData.accentColor}
                    onChange={handleChange}
                    className="w-12 h-10 border rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.accentColor}
                    onChange={handleChange}
                    name="accentColor"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="hideMMOPBranding"
                  checked={formData.hideMMOPBranding}
                  onChange={handleChange}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm font-medium text-gray-700">
                  Hide MMOP Branding (hide "Powered by MMOP")
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Domain Tab */}
        {activeTab === "domain" && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom Domain
              </label>
              <input
                type="text"
                name="customDomain"
                value={formData.customDomain}
                onChange={handleChange}
                placeholder="payments.yourcompany.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter your custom domain (e.g., payments.yourcompany.com)
              </p>
            </div>

            {settings?.customDomain && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-900">
                  <strong>Domain Status:</strong>{" "}
                  {settings.customDomainVerified
                    ? "✓ Verified"
                    : "⏳ Pending Verification"}
                </p>
                {!settings.customDomainVerified && (
                  <button
                    type="button"
                    onClick={handleVerifyDomain}
                    disabled={isVerifying}
                    className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition"
                  >
                    {isVerifying ? "Verifying..." : "Verify Domain"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Email Tab */}
        {activeTab === "email" && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Support Email Address
              </label>
              <input
                type="email"
                name="supportEmailAddress"
                value={formData.supportEmailAddress}
                onChange={handleChange}
                placeholder="support@yourcompany.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sender Email Name
              </label>
              <input
                type="text"
                name="senderEmailName"
                value={formData.senderEmailName}
                onChange={handleChange}
                placeholder="e.g., YourCompany Support"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sender Email Address
              </label>
              <input
                type="email"
                name="senderEmailAddress"
                value={formData.senderEmailAddress}
                onChange={handleChange}
                placeholder="noreply@yourcompany.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* CSS Tab */}
        {activeTab === "css" && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom CSS
              </label>
              <textarea
                name="customCss"
                value={formData.customCss}
                onChange={handleChange}
                placeholder=".my-custom-class { color: red; }"
                rows={10}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                Add custom CSS to override default styles (max 10KB)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom Footer Text
              </label>
              <textarea
                name="customFooterText"
                value={formData.customFooterText}
                onChange={handleChange}
                placeholder="© 2025 Your Company. All rights reserved."
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-4 pt-6 border-t border-gray-200">
          <button
            type="submit"
            disabled={isUpdating || isCreating}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            {isUpdating || isCreating ? "Saving..." : "Save Settings"}
          </button>

          {settings && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-400 transition flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              {isDeleting ? "Deleting..." : "Reset to Defaults"}
            </button>
          )}
        </div>
      </form>

      {/* Preview */}
      <div className="mt-12 p-6 bg-gray-50 rounded-lg border border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Brand Preview
        </h3>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-2">Color Scheme</p>
            <div className="flex gap-4">
              <div
                className="w-16 h-16 rounded border-2 border-gray-200"
                style={{ backgroundColor: formData.primaryColor }}
              />
              <div
                className="w-16 h-16 rounded border-2 border-gray-200"
                style={{ backgroundColor: formData.secondaryColor }}
              />
              <div
                className="w-16 h-16 rounded border-2 border-gray-200"
                style={{ backgroundColor: formData.accentColor }}
              />
            </div>
          </div>

          {formData.companyName && (
            <div>
              <p className="text-sm text-gray-600 mb-2">Company Name</p>
              <h4
                className="text-xl font-bold"
                style={{ color: formData.primaryColor }}
              >
                {formData.companyName}
              </h4>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WhiteLabelAdmin;
