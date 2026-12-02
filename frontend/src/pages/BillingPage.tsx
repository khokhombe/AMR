import React, { useState, useEffect } from "react";
import { apiClient } from "@/services/api-client";
import clsx from "clsx";
import {
  CreditCard,
  TrendingUp,
  FileText,
  AlertTriangle,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Receipt,
} from "lucide-react";

interface Plan {
  id: string;
  name: string;
  price: number;
  monthlyLimit: number;
  features: string[];
  isPopular?: boolean;
}

interface Subscription {
  id: string;
  plan: string;
  status: string;
  monthlyTransactionLimit: number;
  currentUsage: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  nextBillingDate?: string;
  autoRenew: boolean;
}

interface UsageHistory {
  year: number;
  month: number;
  transactionCount: number;
  totalAmount: number;
}

interface UsageData {
  current: {
    currentUsage: number;
    monthlyLimit: number;
    percentUsed: number;
    isOverLimit: boolean;
    isNearLimit: boolean;
  };
  history: UsageHistory[];
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: string;
  dueDate: string;
  createdAt: string;
  description: string;
}

interface BillingSummary {
  totalPaid: number;
  totalPending: number;
  nextDueDate?: string;
  currentPlan: string;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "plans" | "invoices">("overview");
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    try {
      const [subData, plansData, usageData, invData, sumData] = await Promise.all([
        apiClient.getCurrentSubscription(),
        apiClient.getSubscriptionPlans(),
        apiClient.getSubscriptionUsage(6),
        apiClient.getBillingInvoices(),
        apiClient.getCurrentBilling(),
      ]);
      setSubscription(subData.subscription || null);
      setPlans(plansData.plans || []);
      setUsage(usageData);
      setInvoices(invData.invoices || []);
      setSummary(sumData);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load billing data");
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (planName: string) => {
    if (planName === subscription?.plan) return;
    setUpgrading(true);
    try {
      await apiClient.upgradeSubscription(planName);
      await fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to change plan");
    } finally {
      setUpgrading(false);
    }
  };

  const handleCancelSubscription = async () => {
    try {
      await apiClient.cancelSubscription();
      setCancelConfirm(false);
      await fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to cancel subscription");
    }
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const getStatusColor = (status: string) => {
    const s = status.toLowerCase();
    if (s === "paid" || s === "active")
      return "bg-gradient-to-r from-green-100 to-green-50 text-green-700 border border-green-200";
    if (s === "pending")
      return "bg-gradient-to-r from-amber-100 to-amber-50 text-amber-700 border border-amber-200";
    if (s === "failed" || s === "cancelled")
      return "bg-gradient-to-r from-red-100 to-red-50 text-red-700 border border-red-200";
    if (s === "past_due")
      return "bg-gradient-to-r from-orange-100 to-orange-50 text-orange-700 border border-orange-200";
    return "bg-gradient-to-r from-gray-100 to-gray-50 text-gray-700 border border-gray-200";
  };

  const usagePercent = usage?.current?.percentUsed || 0;
  const usageCurrent = usage?.current?.currentUsage || subscription?.currentUsage || 0;
  const usageLimit = usage?.current?.monthlyLimit || subscription?.monthlyTransactionLimit || 0;
  const isUnlimited = usageLimit === 999999999 || usageLimit === -1;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading billing data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-6 px-4 sm:py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2 sm:text-3xl">
            Billing & Subscription
          </h1>
          <p className="text-gray-600 text-sm sm:text-base">
            Manage your plan, track usage, and view invoices
          </p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm sm:mb-6">
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 sm:gap-4 mb-4 border-b border-gray-300 overflow-x-auto sm:mb-6">
          {(["overview", "plans", "invoices"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={clsx(
                "px-4 py-2.5 sm:px-6 sm:py-3 font-semibold transition-colors duration-200 border-b-2 capitalize whitespace-nowrap text-sm sm:text-base",
                activeTab === tab
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-600 hover:text-gray-900",
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* ============ OVERVIEW TAB ============ */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Current Plan Card */}
            {subscription && (
              <div className="bg-white rounded-xl shadow-lg p-5 sm:p-8">
                <div className="flex items-center gap-3 mb-4 sm:mb-6">
                  <CreditCard className="h-6 w-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Current Subscription</h2>
                </div>

                <div className="grid gap-6 md:grid-cols-2 md:gap-8">
                  <div>
                    <div className="mb-4">
                      <p className="text-gray-600 text-sm">Current Plan</p>
                      <p className="text-2xl font-bold text-gray-900 sm:text-3xl">{subscription.plan}</p>
                    </div>
                    <div className="mb-4">
                      <span
                        className={clsx(
                          "inline-block px-3 py-1.5 rounded-full text-sm font-semibold sm:px-4 sm:py-2",
                          getStatusColor(subscription.status),
                        )}
                      >
                        {subscription.status}
                      </span>
                    </div>
                    <div className="text-gray-600 text-sm space-y-2">
                      <p>
                        Period: {formatDate(subscription.currentPeriodStart)} -{" "}
                        {formatDate(subscription.currentPeriodEnd)}
                      </p>
                      {subscription.nextBillingDate && (
                        <p>Next billing: {formatDate(subscription.nextBillingDate)}</p>
                      )}
                    </div>
                  </div>

                  {/* Usage */}
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-4">Monthly Usage</h3>
                    <div className="bg-gray-100 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-gray-600">
                          {usageCurrent.toLocaleString()} /{" "}
                          {isUnlimited ? "Unlimited" : usageLimit.toLocaleString()}
                        </span>
                        {!isUnlimited && (
                          <span
                            className={clsx(
                              "text-sm font-semibold",
                              usagePercent > 80 ? "text-red-600" : "text-gray-600",
                            )}
                          >
                            {Math.round(usagePercent)}%
                          </span>
                        )}
                      </div>
                      {!isUnlimited && (
                        <div className="w-full bg-gray-300 rounded-full h-2">
                          <div
                            className={clsx(
                              "h-2 rounded-full transition-all duration-300",
                              usagePercent > 80 ? "bg-red-600" : "bg-blue-600",
                            )}
                            style={{ width: `${Math.min(usagePercent, 100)}%` }}
                          />
                        </div>
                      )}
                      <p className="text-xs text-gray-600 mt-3">
                        Transactions this billing period
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-3 mt-6 pt-5 border-t border-gray-200 sm:flex-row sm:gap-4 sm:mt-8 sm:pt-6">
                  <button
                    onClick={() => setActiveTab("plans")}
                    className="w-full px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold sm:w-auto"
                  >
                    Change Plan
                  </button>
                  {subscription.status === "ACTIVE" && (
                    <button
                      onClick={() => setCancelConfirm(true)}
                      className="w-full px-6 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors sm:w-auto"
                    >
                      Cancel Subscription
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Usage Chart */}
            {usage && usage.history && usage.history.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg p-5 sm:p-8">
                <div className="flex items-center gap-3 mb-4 sm:mb-6">
                  <TrendingUp className="h-6 w-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Usage History</h2>
                </div>

                <div className="flex items-end gap-1.5 h-40 sm:gap-2 sm:h-48">
                  {usage.history.map((entry, idx) => {
                    const maxVal = Math.max(...usage.history.map((h) => h.transactionCount), 1);
                    const heightPercent = (entry.transactionCount / maxVal) * 100;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-[10px] sm:text-xs text-gray-500 font-medium">
                          {entry.transactionCount}
                        </span>
                        <div
                          className="w-full bg-blue-500 rounded-t-md transition-all duration-300 hover:bg-blue-600"
                          style={{ height: `${Math.max(heightPercent, 4)}%` }}
                          title={`${MONTH_NAMES[entry.month - 1]} ${entry.year}: ${entry.transactionCount} transactions, MWK ${entry.totalAmount.toLocaleString()}`}
                        />
                        <span className="text-[10px] sm:text-xs text-gray-500">
                          {MONTH_NAMES[entry.month - 1]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Billing Summary */}
            {summary && (
              <div className="billing-summary-grid sm:grid sm:grid-cols-3 sm:gap-6">
                <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <p className="text-gray-600 text-sm font-medium">Total Paid (30 days)</p>
                  </div>
                  <p className="text-2xl font-bold text-green-600 sm:text-3xl">
                    MWK {summary.totalPaid.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    <p className="text-gray-600 text-sm font-medium">Pending Payment</p>
                  </div>
                  <p className="text-2xl font-bold text-yellow-600 sm:text-3xl">
                    MWK {summary.totalPending.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <Receipt className="h-5 w-5 text-blue-600" />
                    <p className="text-gray-600 text-sm font-medium">Next Due Date</p>
                  </div>
                  <p className="text-xl font-bold text-gray-900">
                    {summary.nextDueDate ? formatDate(summary.nextDueDate) : "N/A"}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============ PLANS TAB ============ */}
        {activeTab === "plans" && (
          <div className="space-y-6 sm:space-y-8">
            <div className="billing-plan-grid sm:grid sm:grid-cols-3 sm:gap-8">
              {plans.map((plan) => {
                const isCurrent = (plan.id || plan.name).toUpperCase() === subscription?.plan;
                return (
                  <div
                    key={plan.id}
                    className={clsx(
                      "rounded-xl shadow-lg overflow-hidden transition-all duration-300",
                      plan.isPopular
                        ? "bg-gradient-to-br from-blue-600 to-indigo-700 text-white sm:scale-105"
                        : "bg-white text-gray-900",
                    )}
                  >
                    {plan.isPopular && (
                      <div className="bg-yellow-400 text-gray-900 text-center py-2 font-semibold text-sm">
                        MOST POPULAR
                      </div>
                    )}
                    <div className="p-5 sm:p-8">
                      <h3 className="text-xl font-bold mb-2 sm:text-2xl">{plan.name}</h3>
                      <div className="mb-5 sm:mb-6">
                        <span className="text-3xl font-bold sm:text-5xl">
                          {plan.price === 0 ? "Free" : `$${plan.price}`}
                        </span>
                        {plan.price > 0 && <span className="text-base sm:text-lg">/month</span>}
                      </div>
                      <div className="mb-5 pb-5 border-b border-opacity-30 border-gray-300 sm:mb-6 sm:pb-6">
                        <p className="text-sm opacity-90">
                          {plan.monthlyLimit === 999999999 || plan.monthlyLimit === -1
                            ? "Unlimited transactions"
                            : `${(plan.monthlyLimit / 1000).toFixed(1)}K transactions/month`}
                        </p>
                      </div>
                      <ul className="space-y-2.5 mb-6 sm:space-y-3 sm:mb-8">
                        {plan.features.map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span
                              className={clsx(
                                "mt-1",
                                plan.isPopular ? "text-yellow-300" : "text-green-500",
                              )}
                            >
                              ✓
                            </span>
                            <span className="opacity-90 text-sm">{feature}</span>
                          </li>
                        ))}
                      </ul>
                      {isCurrent ? (
                        <button className="w-full py-3 rounded-lg font-semibold bg-gray-300 text-gray-600 cursor-not-allowed">
                          Current Plan
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUpgrade(plan.id || plan.name.toUpperCase())}
                          disabled={upgrading}
                          className={clsx(
                            "w-full py-3 rounded-lg font-semibold transition-colors duration-200",
                            plan.isPopular
                              ? "bg-yellow-400 text-gray-900 hover:bg-yellow-300"
                              : "bg-blue-600 text-white hover:bg-blue-700",
                            upgrading && "opacity-50 cursor-not-allowed",
                          )}
                        >
                          {upgrading ? "Processing..." : plan.price > 0 ? "Subscribe" : "Downgrade"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {plans.length === 0 && (
              <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                <p className="text-gray-600">No plans available at the moment.</p>
              </div>
            )}
          </div>
        )}

        {/* ============ INVOICES TAB ============ */}
        {activeTab === "invoices" && (
          <div className="bg-white rounded-xl shadow-lg p-5 sm:p-8">
            <div className="flex items-center gap-3 mb-4 sm:mb-6">
              <FileText className="h-6 w-6 text-blue-600" />
              <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Invoice History</h2>
            </div>

            {invoices.length > 0 ? (
              <>
                {/* Mobile card view */}
                <div className="sm:hidden space-y-3">
                  {invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="rounded-xl border border-gray-200 p-4"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="font-medium text-gray-900">{invoice.invoiceNumber}</span>
                        <span
                          className={clsx(
                            "inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold",
                            getStatusColor(invoice.status),
                          )}
                        >
                          {invoice.status}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <div className="flex justify-between">
                          <span>Amount:</span>
                          <span className="font-semibold text-gray-900">MWK {invoice.amount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Created:</span>
                          <span>{formatDate(invoice.createdAt)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Due:</span>
                          <span>{formatDate(invoice.dueDate)}</span>
                        </div>
                      </div>
                      <button className="mt-3 w-full text-center text-blue-600 hover:text-blue-800 font-semibold flex items-center justify-center gap-1 py-2 border border-blue-200 rounded-lg hover:bg-blue-50 transition">
                        <Download className="h-4 w-4" />
                        Download PDF
                      </button>
                    </div>
                  ))}
                </div>

                {/* Desktop table view */}
                <div className="table-responsive hidden sm:block">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Invoice #</th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Date</th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Amount</th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Due Date</th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Status</th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((invoice) => (
                        <tr
                          key={invoice.id}
                          className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
                        >
                          <td className="py-3 px-4 text-gray-900 font-medium">
                            {invoice.invoiceNumber}
                          </td>
                          <td className="py-3 px-4 text-gray-600">{formatDate(invoice.createdAt)}</td>
                          <td className="py-3 px-4 text-gray-900 font-semibold">
                            MWK {invoice.amount.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-gray-600">{formatDate(invoice.dueDate)}</td>
                          <td className="py-3 px-4">
                            <span
                              className={clsx(
                                "inline-block px-3 py-1 rounded-full text-xs font-semibold",
                                getStatusColor(invoice.status),
                              )}
                            >
                              {invoice.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <button className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1">
                              <Download className="h-4 w-4" />
                              PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-gray-600 text-center py-12">
                No invoices yet. Start your subscription to see invoices.
              </p>
            )}
          </div>
        )}

        {/* Cancel Confirmation Modal */}
        {cancelConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-2xl sm:p-8">
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="h-6 w-6 text-red-600" />
                <h3 className="text-xl font-bold text-gray-900">Cancel Subscription?</h3>
              </div>
              <p className="text-gray-600 mb-6">
                Are you sure you want to cancel your subscription? You'll lose access to premium
                features at the end of your billing period.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                <button
                  onClick={() => setCancelConfirm(false)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 hover:bg-gray-100 font-medium sm:flex-1"
                >
                  Keep Subscription
                </button>
                <button
                  onClick={handleCancelSubscription}
                  className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium sm:flex-1"
                >
                  Yes, Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
