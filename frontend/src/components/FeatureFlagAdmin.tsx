import React, { useState, useCallback } from "react";
import {
  useAllFeatureFlags,
  useFeatureFlagOverride,
  useOrgFeatureFlags,
  FEATURE_FLAGS,
} from "../hooks/useFeatureFlag";
import {
  Toggle,
  Badge,
  Button,
  Input,
  Select,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui";
import {
  Settings,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Copy,
  Edit2,
  Save,
  X,
  Filter,
  Download,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api-client";

interface FeatureFlagData {
  id: string;
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  rolloutPercent: number;
  requiredTier: string | null;
  category: string;
}

interface FeatureFlagOverrideData {
  id: string;
  flagId: string;
  organizationId?: string;
  userId?: string;
  enabled: boolean;
  reason?: string;
  createdAt: string;
}

export const FeatureFlagAdmin: React.FC = () => {
  const { flags, isLoading, error, refetch } = useAllFeatureFlags();
  const { setOverride, isLoading: isSettingOverride } =
    useFeatureFlagOverride();

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [isOverrideDialogOpen, setIsOverrideDialogOpen] = useState(false);
  const [selectedFlag, setSelectedFlag] = useState<FeatureFlagData | null>(
    null,
  );
  const [overrideScope, setOverrideScope] = useState<"org" | "user">("org");
  const [overrideValue, setOverrideValue] = useState<string>(""); // org ID or user ID
  const [overrideEnabled, setOverrideEnabled] = useState(true);
  const [overrideReason, setOverrideReason] = useState("");

  // Filter flags
  const filteredFlags = flags.filter((flag) => {
    const matchesCategory =
      selectedCategory === "all" || flag.category === selectedCategory;
    const matchesSearch =
      flag.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      flag.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      flag.description.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  // Get unique categories
  const categories = Array.from(new Set(flags.map((flag) => flag.category)));

  // Handle override submission
  const handleSetOverride = useCallback(async () => {
    if (!selectedFlag || !overrideValue) return;

    try {
      await setOverride({
        flagKey: selectedFlag.key,
        enabled: overrideEnabled,
        organizationId: overrideScope === "org" ? overrideValue : undefined,
        userId: overrideScope === "user" ? overrideValue : undefined,
        reason: overrideReason,
      });

      // Close dialog and reset form
      setIsOverrideDialogOpen(false);
      setSelectedFlag(null);
      setOverrideValue("");
      setOverrideReason("");
      setOverrideEnabled(true);

      // Refresh flags
      refetch();

      // Show success toast
      alert(`Override set for ${selectedFlag.name}`);
    } catch (error) {
      alert(`Error setting override: ${error}`);
    }
  }, [
    selectedFlag,
    overrideScope,
    overrideValue,
    overrideEnabled,
    overrideReason,
    setOverride,
    refetch,
  ]);

  const getTierBadgeColor = (tier: string | null): string => {
    switch (tier) {
      case "STARTER":
        return "bg-blue-100 text-blue-800";
      case "PROFESSIONAL":
        return "bg-purple-100 text-purple-800";
      case "ENTERPRISE":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getCategoryBadgeColor = (category: string): string => {
    switch (category) {
      case "core":
        return "bg-green-100 text-green-800";
      case "advanced":
        return "bg-blue-100 text-blue-800";
      case "enterprise":
        return "bg-red-100 text-red-800";
      case "beta":
        return "bg-yellow-100 text-yellow-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin">
          <RefreshCw className="w-8 h-8 text-blue-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-gray-50 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Settings className="w-8 h-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Feature Flags</h1>
            <p className="text-gray-600">
              Manage feature visibility by tier and organization
            </p>
          </div>
        </div>
        <Button
          onClick={() => refetch()}
          variant="outline"
          className="flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          <span>{error.message}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 items-center flex-wrap">
        <div className="flex-1 min-w-64">
          <Input
            placeholder="Search flags by name or key..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full"
          />
        </div>
        <Select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="min-w-40"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </Select>
      </div>

      {/* Flags Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredFlags.map((flag) => (
          <div
            key={flag.id}
            className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-lg transition-shadow"
          >
            {/* Flag Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-semibold text-gray-900">{flag.name}</h3>
                  <Badge className={getCategoryBadgeColor(flag.category)}>
                    {flag.category}
                  </Badge>
                </div>
                <code className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                  {flag.key}
                </code>
              </div>
              <Button
                onClick={() => {
                  setSelectedFlag(flag);
                  setIsOverrideDialogOpen(true);
                }}
                variant="ghost"
                size="sm"
                className="flex items-center gap-1"
              >
                <Edit2 className="w-4 h-4" />
                Override
              </Button>
            </div>

            {/* Description */}
            <p className="text-sm text-gray-600 mb-3">{flag.description}</p>

            {/* Details */}
            <div className="space-y-2 text-sm">
              {/* Default Enabled */}
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Default Enabled:</span>
                <div className="flex items-center gap-2">
                  {flag.defaultEnabled ? (
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  ) : (
                    <XCircle className="w-4 h-4 text-gray-400" />
                  )}
                  <span className="font-medium">
                    {flag.defaultEnabled ? "Yes" : "No"}
                  </span>
                </div>
              </div>

              {/* Tier Required */}
              {flag.requiredTier && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Required Tier:</span>
                  <Badge className={getTierBadgeColor(flag.requiredTier)}>
                    {flag.requiredTier}
                  </Badge>
                </div>
              )}

              {/* Rollout Percent */}
              {flag.rolloutPercent > 0 && flag.rolloutPercent < 100 && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Rollout:</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${flag.rolloutPercent}%` }}
                      />
                    </div>
                    <span className="font-medium text-xs">
                      {flag.rolloutPercent}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredFlags.length === 0 && (
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900">No flags found</h3>
          <p className="text-gray-600">
            Try adjusting your search or category filters
          </p>
        </div>
      )}

      {/* Override Dialog */}
      <Dialog
        open={isOverrideDialogOpen}
        onOpenChange={setIsOverrideDialogOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Set Feature Flag Override</DialogTitle>
            <DialogDescription>
              Create an override for {selectedFlag?.name || "this feature"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Scope Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Override Scope
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    value="org"
                    checked={overrideScope === "org"}
                    onChange={(e) => setOverrideScope(e.target.value as "org")}
                  />
                  <span>Organization</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    value="user"
                    checked={overrideScope === "user"}
                    onChange={(e) => setOverrideScope(e.target.value as "user")}
                  />
                  <span>User</span>
                </label>
              </div>
            </div>

            {/* ID Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {overrideScope === "org" ? "Organization ID" : "User ID"}
              </label>
              <Input
                placeholder={`Enter ${overrideScope} ID`}
                value={overrideValue}
                onChange={(e) => setOverrideValue(e.target.value)}
              />
            </div>

            {/* Enabled Toggle */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700">
                Enable Feature
              </label>
              <Toggle checked={overrideEnabled} onChange={setOverrideEnabled} />
            </div>

            {/* Reason */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason (optional)
              </label>
              <Input
                placeholder="Why is this override being set?"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsOverrideDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSetOverride}
              disabled={!overrideValue || isSettingOverride}
              className="flex items-center gap-2"
            >
              {isSettingOverride ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Set Override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FeatureFlagAdmin;
