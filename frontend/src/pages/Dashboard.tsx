import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth-store";
import { apiClient } from "@/services/api-client";
import TypewriterHeadline from "@/components/TypewriterHeadline";
import MetricWidget from "@/components/MetricWidget";
import {
  Package,
  ArrowRightLeft,
  RefreshCw,
  BarChart3,
  TrendingUp,
  FileText,
  Download,
  Zap,
  ShieldCheck,
  AlertCircle,
  FileCode,
  CheckCircle,
  Clock,
} from "lucide-react";

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action: string;
  color: "primary" | "purple" | "yellow" | "green" | "red" | "blue";
  path: string;
  delay: number;
}

const FeatureCard: React.FC<FeatureCardProps> = ({
  icon,
  title,
  description,
  action,
  color,
  path,
  delay,
}) => {
  const navigate = useNavigate();

  const colorMap = {
    primary: {
      bg: "from-primary-500 to-primary-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-primary-600 hover:bg-primary-50",
      icon: "from-primary-400/20 to-primary-500/20",
    },
    purple: {
      bg: "from-purple-500 to-purple-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-purple-600 hover:bg-purple-50",
      icon: "from-purple-400/20 to-purple-500/20",
    },
    yellow: {
      bg: "from-amber-500 to-yellow-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-amber-600 hover:bg-amber-50",
      icon: "from-amber-400/20 to-amber-500/20",
    },
    green: {
      bg: "from-emerald-500 to-green-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-emerald-600 hover:bg-emerald-50",
      icon: "from-emerald-400/20 to-emerald-500/20",
    },
    red: {
      bg: "from-rose-500 to-red-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-rose-600 hover:bg-rose-50",
      icon: "from-rose-400/20 to-rose-500/20",
    },
    blue: {
      bg: "from-blue-500 to-blue-600",
      hover: "hover:shadow-2xl hover:scale-105",
      button: "bg-white text-blue-600 hover:bg-blue-50",
      icon: "from-blue-400/20 to-blue-500/20",
    },
  };

  const styles = colorMap[color];

  return (
    <div
      className={`bg-gradient-to-br ${styles.bg} rounded-2xl shadow-lg hover:shadow-2xl p-8 text-white cursor-pointer group transition-all duration-500 ${styles.hover} animate-fade-in`}
      onClick={() => navigate(path)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate(path);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${title} navigation card`}
      style={{
        animationDelay: `${delay * 100}ms`,
      }}
    >
      <div className="flex items-start justify-between mb-6">
        <div
          className={`bg-gradient-to-br ${styles.icon} rounded-xl p-4 backdrop-blur group-hover:scale-125 transition-all duration-300 flex items-center justify-center shadow-md`}
        >
          {typeof icon === "string" ? (
            <span className="text-4xl">{icon}</span>
          ) : (
            icon
          )}
        </div>
        <div className="text-white/30 group-hover:text-white/60 transition-colors duration-300">
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 7l5 5m0 0l-5 5m5-5H6"
            />
          </svg>
        </div>
      </div>
      <h3 className="text-2xl font-bold mb-3 group-hover:text-white/90 transition-colors duration-300">
        {title}
      </h3>
      <p className="text-white/80 text-sm mb-6 min-h-[2.5rem]">{description}</p>
      <button
        onClick={(e) => {
          e.stopPropagation();
          navigate(path);
        }}
        className={`w-full ${styles.button} font-semibold py-3 rounded-xl transition-all duration-300 transform group-hover:shadow-xl`}
      >
        {action}
      </button>
    </div>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, token, getProfile } = useAuthStore();
  const [isLoaded, setIsLoaded] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [metrics, setMetrics] = useState({
    totalBatches: 0,
    totalPayments: 0,
    successfulPayments: 0,
    totalAmount: 0,
    loading: true,
  });

  useEffect(() => {
    // If no user but has token, fetch profile
    if (token && !user) {
      getProfile();
    }
    setIsLoaded(true);
  }, [token, user, getProfile]);

  // Fetch dashboard metrics
  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const [batchesRes, analyticsRes] = await Promise.all([
          apiClient.listBatches().catch(() => ({ batches: [] })),
          apiClient
            .get("/analytics/summary")
            .catch(() => ({ data: { data: {} } })),
        ]);

        const batches = batchesRes.batches || [];
        const analyticsData = analyticsRes.data?.data || {};

        // Calculate metrics
        const totalPayments = batches.reduce(
          (sum: number, b: any) => sum + (b.totalCount || 0),
          0,
        );
        const successfulPayments = batches.reduce(
          (sum: number, b: any) => sum + (b.successCount || 0),
          0,
        );
        const totalAmount = batches.reduce(
          (sum: number, b: any) => sum + (b.totalAmount || 0),
          0,
        );

        setMetrics({
          totalBatches: batches.length,
          totalPayments,
          successfulPayments,
          totalAmount,
          loading: false,
        });
      } catch (err) {
        console.error("Failed to fetch metrics:", err);
        setMetrics((prev) => ({ ...prev, loading: false }));
      }
    };

    if (isLoaded) {
      fetchMetrics();
      // Refresh metrics every 30 seconds
      const interval = setInterval(fetchMetrics, 30000);
      return () => clearInterval(interval);
    }
  }, [isLoaded]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="relative z-10 space-y-8">
        <div
          className={`rounded-[2rem] border border-slate-200 bg-white/90 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur md:p-8 ${
            isLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary-600">
                Welcome back
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                <span>{user?.firstName || "There"},</span>{" "}
                <span className="text-primary-600">
                  let&apos;s keep operations moving.
                </span>
              </h1>
              <div className="mt-4">
                <TypewriterHeadline
                  sentences={[
                    "Send thousands of payments instantly",
                    "Reconcile automatically",
                    "Generate audit-ready reports",
                  ]}
                  typingSpeed={40}
                  pauseDuration={2500}
                  erasingSpeed={25}
                  loopDelay={300}
                  textClassName="text-lg font-semibold text-slate-600 sm:text-xl"
                  cursorClassName="bg-primary-600"
                />
              </div>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Enterprise-grade payment infrastructure for organizations that
                move money at scale.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <div className="font-semibold text-slate-900">
                Today&apos;s focus
              </div>
              <div className="mt-1">
                Review batches, confirm payments, and monitor exceptions.
              </div>
            </div>
          </div>
        </div>

        {/* Primary Feature Cards - Main Navigation */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Package className="w-8 h-8" />}
              title="Batches"
              description="Create and manage payment batches. Upload CSV files and organize recipients at scale."
              action="Create Batch →"
              color="primary"
              path="/batches"
              delay={0}
            />
            <FeatureCard
              icon={<ArrowRightLeft className="w-8 h-8" />}
              title="Payments"
              description="Track payment processing in real-time. Monitor status, success rates, and transaction details."
              action="View Payments →"
              color="purple"
              path="/payments"
              delay={1}
            />
            <FeatureCard
              icon={<RefreshCw className="w-8 h-8" />}
              title="Reconciliation"
              description="Automatically identify payment discrepancies. Resolve mismatches and maintain accuracy."
              action="Check Status →"
              color="yellow"
              path="/reconciliation"
              delay={2}
            />
            <FeatureCard
              icon={<BarChart3 className="w-8 h-8" />}
              title="Reports"
              description="Generate Excel and PDF reports with complete audit trails. Export data for compliance."
              action="Generate Report →"
              color="green"
              path="/reports"
              delay={3}
            />
            {user?.role === "ADMIN" && (
              <FeatureCard
                icon={<TrendingUp className="w-8 h-8" />}
                title="User Management"
                description="Manage team members, assign roles, and control access. Admin, Finance, or Viewer permissions."
                action="Manage Users →"
                color="red"
                path="/admin/users"
                delay={4}
              />
            )}
            <FeatureCard
              icon={<FileText className="w-8 h-8" />}
              title="Settings"
              description="Update your profile, change password, and configure account preferences and security options."
              action="Go to Settings →"
              color="blue"
              path="/settings"
              delay={user?.role === "ADMIN" ? 5 : 4}
            />
          </div>
        </div>

        {/* Real-Time Metrics Section */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-2">
              <div className="h-1 w-12 bg-gradient-to-r from-primary-400 to-primary-300 rounded-full"></div>
              <span className="text-xs font-semibold uppercase tracking-widest text-primary-300">
                Metrics
              </span>
            </div>
            <h2 className="text-5xl font-black text-white mb-3 drop-shadow-lg">
              Real-Time Platform Metrics
            </h2>
            <p className="text-primary-100 text-lg font-medium">
              Live overview of your payment processing activity
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricWidget
              title="Active Batches"
              value={metrics.totalBatches}
              icon={<Package className="w-5 h-5" />}
              color="blue"
              loading={metrics.loading}
              footer="Payment batches created"
              change={{ value: 12, isPositive: true }}
            />
            <MetricWidget
              title="Total Payments"
              value={metrics.totalPayments.toLocaleString()}
              icon={<ArrowRightLeft className="w-5 h-5" />}
              color="purple"
              loading={metrics.loading}
              footer="All payment records"
              change={{ value: 8, isPositive: true }}
            />
            <MetricWidget
              title="Successful Payments"
              value={metrics.successfulPayments.toLocaleString()}
              icon={<CheckCircle className="w-5 h-5" />}
              color="green"
              loading={metrics.loading}
              footer={`Success rate: ${
                metrics.totalPayments > 0
                  ? (
                      (metrics.successfulPayments / metrics.totalPayments) *
                      100
                    ).toFixed(1)
                  : 0
              }%`}
              change={{ value: 5, isPositive: true }}
            />
            <MetricWidget
              title="Total Amount"
              value={metrics.totalAmount.toLocaleString()}
              unit="MWK"
              icon={<TrendingUp className="w-5 h-5" />}
              color="amber"
              loading={metrics.loading}
              footer="Processed funds"
              change={{ value: 15, isPositive: true }}
            />
          </div>

          {/* Auto-Refresh Notice */}
          <div className="mt-6 flex items-center gap-2 text-sm text-primary-300">
            <Clock className="w-4 h-4" />
            <span>
              Metrics update every 30 seconds • Last updated:{" "}
              {new Date().toLocaleTimeString()}
            </span>
          </div>
        </div>

        {/* Quick Stats / Stats Banner */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <style>{`
            @keyframes textShimmer {
              0% {
                background-position: -1000px 0;
              }
              100% {
                background-position: 1000px 0;
              }
            }
            .text-shimmer {
              background: linear-gradient(
                90deg,
                #1f2937 0%,
                #ffffff 50%,
                #1f2937 100%
              );
              background-size: 1000px 100%;
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              background-clip: text;
            }
            .text-shimmer-purple {
              background: linear-gradient(
                90deg,
                #a78bfa 0%,
                #ffffff 50%,
                #a78bfa 100%
              );
              background-size: 1000px 100%;
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              background-clip: text;
            }
            .text-shimmer-blue {
              background: linear-gradient(
                90deg,
                #60a5fa 0%,
                #ffffff 50%,
                #60a5fa 100%
              );
              background-size: 1000px 100%;
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              background-clip: text;
            }
            .stats-card:hover .text-shimmer,
            .stats-card:hover .text-shimmer-purple,
            .stats-card:hover .text-shimmer-blue {
              animation: textShimmer 4s cubic-bezier(0.4, 0, 0.2, 1);
            }
          `}</style>
          <div className="bg-gradient-to-r from-slate-800 to-slate-700 border border-slate-700 rounded-2xl p-8 backdrop-blur">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div
                className="text-center animate-fade-in stats-card group relative"
                style={{ animationDelay: "200ms" }}
                onMouseMove={handleMouseMove}
              >
                <div
                  className="text-4xl font-bold text-shimmer group-hover:text-shimmer mb-2 relative inline-block"
                  style={
                    {
                      backgroundPosition: `${mousePos.x}% ${mousePos.y}%`,
                    } as React.CSSProperties
                  }
                >
                  Unlimited
                </div>
                <p className="text-primary-100 text-sm">
                  Payment Recipients per Batch
                </p>
              </div>
              <div
                className="text-center animate-fade-in stats-card group relative"
                style={{ animationDelay: "300ms" }}
                onMouseMove={handleMouseMove}
              >
                <div
                  className="text-4xl font-bold text-shimmer-purple group-hover:text-shimmer-purple mb-2 relative inline-block"
                  style={
                    {
                      backgroundPosition: `${mousePos.x}% ${mousePos.y}%`,
                    } as React.CSSProperties
                  }
                >
                  99.9%
                </div>
                <p className="text-primary-100 text-sm">
                  Success Rate on Processing
                </p>
              </div>
              <div
                className="text-center animate-fade-in stats-card group relative"
                style={{ animationDelay: "400ms" }}
                onMouseMove={handleMouseMove}
              >
                <div
                  className="text-4xl font-bold text-shimmer-blue group-hover:text-shimmer-blue mb-2 relative inline-block"
                  style={
                    {
                      backgroundPosition: `${mousePos.x}% ${mousePos.y}%`,
                    } as React.CSSProperties
                  }
                >
                  Real-time
                </div>
                <p className="text-primary-100 text-sm">
                  Reconciliation & Audit Logs
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Getting Started - Improved */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="bg-gradient-to-br from-primary-900 via-primary-800 to-primary-900 rounded-3xl shadow-2xl p-12 text-white border border-primary-700/50 backdrop-blur">
            <div className="mb-12">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-1 w-8 bg-gradient-to-r from-white to-primary-200 rounded-full"></div>
                <h2 className="text-sm font-bold uppercase tracking-widest text-primary-200">
                  Getting Started
                </h2>
              </div>
              <h3 className="text-4xl font-black mb-3 text-white">
                Launch Your First Payment Run in 4 Steps
              </h3>
              <p className="text-lg text-primary-100 font-light max-w-2xl">
                From batch creation to reconciliation, we guide you through
                every step of the payment process.
              </p>
            </div>

            {/* Interactive Step Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
              {[
                {
                  icon: <Package className="w-6 h-6 text-white" />,
                  title: "Create Batch",
                  description:
                    "Set up a new payment batch with a name and description",
                  action: "Create Now",
                  path: "/batches",
                },
                {
                  icon: <FileCode className="w-6 h-6 text-white" />,
                  title: "Upload CSV",
                  description:
                    "Import recipient list with phone numbers and amounts",
                  action: "Go to Batches",
                  path: "/batches",
                },
                {
                  icon: <Zap className="w-6 h-6 text-white" />,
                  title: "Process Payments",
                  description:
                    "Send payments to Airtel Money gateway instantly",
                  action: "View Payments",
                  path: "/payments",
                },
                {
                  icon: <RefreshCw className="w-6 h-6 text-white" />,
                  title: "Reconcile & Report",
                  description:
                    "Verify all payments and generate audit-ready reports",
                  action: "Check Status",
                  path: "/reconciliation",
                },
              ].map((step, i) => (
                <div
                  key={step.title}
                  className="bg-white bg-opacity-5 backdrop-blur-sm rounded-2xl p-6 border border-white border-opacity-10 hover:bg-opacity-10 transition-all duration-300 group cursor-pointer animate-fade-in"
                  style={{ animationDelay: `${600 + i * 100}ms` }}
                  onClick={() => navigate(step.path)}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="bg-gradient-to-br from-white/20 to-white/5 rounded-xl w-14 h-14 flex items-center justify-center group-hover:from-primary-400/30 group-hover:to-primary-200/10 transition-all duration-300">
                      {step.icon}
                    </div>
                    <h4 className="text-lg font-bold group-hover:text-white/90 transition-colors">
                      {step.title}
                    </h4>
                  </div>
                  <p className="text-primary-100 text-sm mb-5 min-h-[2.5rem] font-light">
                    {step.description}
                  </p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(step.path);
                    }}
                    className="w-full bg-white text-primary-700 hover:bg-primary-50 font-semibold py-2.5 rounded-lg transition-all duration-300 text-sm"
                  >
                    {step.action} →
                  </button>
                </div>
              ))}
            </div>

            {/* Quick Tips Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-white/10">
              <div
                className="flex gap-4 items-start animate-fade-in"
                style={{ animationDelay: "1000ms" }}
              >
                <FileCode className="w-6 h-6 text-primary-300 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white mb-1">CSV Format</div>
                  <div className="text-xs text-primary-100 font-light">
                    phoneNumber, amount, reference
                  </div>
                </div>
              </div>
              <div
                className="flex gap-4 items-start animate-fade-in"
                style={{ animationDelay: "1100ms" }}
              >
                <Zap className="w-6 h-6 text-primary-300 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white mb-1">
                    Lightning Fast
                  </div>
                  <div className="text-xs text-primary-100 font-light">
                    5,000 payments in ~10 minutes
                  </div>
                </div>
              </div>
              <div
                className="flex gap-4 items-start animate-fade-in"
                style={{ animationDelay: "1200ms" }}
              >
                <ShieldCheck className="w-6 h-6 text-primary-300 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white mb-1">Audit Ready</div>
                  <div className="text-xs text-primary-100 font-light">
                    Complete audit trails and logs
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Quick Navigation - Direct Access Links */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-2">
              <div className="h-1 w-12 bg-gradient-to-r from-blue-400 to-blue-300 rounded-full"></div>
              <span className="text-xs font-semibold uppercase tracking-widest text-blue-300">
                Navigation
              </span>
            </div>
            <h2 className="text-5xl font-black text-white drop-shadow-lg">
              Quick Access
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <button
              onClick={() => navigate("/batches")}
              className="bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white p-6 rounded-xl transition-all duration-300 hover:shadow-lg hover:scale-105 flex flex-col items-start gap-2 group"
            >
              <Package className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <div className="font-bold text-left">Payment Batches</div>
              <div className="text-xs text-blue-100 font-light">
                Create & manage batches
              </div>
            </button>

            <button
              onClick={() => navigate("/payments")}
              className="bg-gradient-to-br from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white p-6 rounded-xl transition-all duration-300 hover:shadow-lg hover:scale-105 flex flex-col items-start gap-2 group"
            >
              <ArrowRightLeft className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <div className="font-bold text-left">Payments</div>
              <div className="text-xs text-purple-100 font-light">
                Track all payments
              </div>
            </button>

            <button
              onClick={() => navigate("/reports")}
              className="bg-gradient-to-br from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white p-6 rounded-xl transition-all duration-300 hover:shadow-lg hover:scale-105 flex flex-col items-start gap-2 group"
            >
              <BarChart3 className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <div className="font-bold text-left">Reports</div>
              <div className="text-xs text-green-100 font-light">
                View & download reports
              </div>
            </button>

            <button
              onClick={() => navigate("/reconciliation")}
              className="bg-gradient-to-br from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white p-6 rounded-xl transition-all duration-300 hover:shadow-lg hover:scale-105 flex flex-col items-start gap-2 group"
            >
              <RefreshCw className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <div className="font-bold text-left">Reconciliation</div>
              <div className="text-xs text-amber-100 font-light">
                Verify & reconcile data
              </div>
            </button>
          </div>
        </div>
        {/* FAQ - Help Section */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-1 w-8 bg-gradient-to-r from-primary-500 to-purple-500 rounded-full"></div>
              <h2 className="text-sm font-bold uppercase tracking-widest text-primary-300">
                Help & Documentation
              </h2>
            </div>
            <h3 className="text-5xl font-black text-white drop-shadow-lg">
              Quick Answers to Common Questions
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                icon: <FileCode className="w-6 h-6 text-primary-400" />,
                title: "CSV Format",
                desc: "Your CSV needs: phoneNumber, amount, reference",
                example: "265991234567, 50000, REF-001",
              },
              {
                icon: <Zap className="w-6 h-6 text-primary-400" />,
                title: "Processing Speed",
                desc: "5,000 payments process in approximately 10 minutes",
                example: "100 payments ≈ 1 min | 50,000 payments ≈ 100 min",
              },
              {
                icon: <ShieldCheck className="w-6 h-6 text-primary-400" />,
                title: "Track Status",
                desc: "Monitor payments, reconciliation, and audit logs in real-time",
                example: "View on Payments page, Reconciliation, or Reports",
              },
              {
                icon: <AlertCircle className="w-6 h-6 text-primary-400" />,
                title: "Failed Payments",
                desc: "Automatically flagged for resolution with clear failure reasons",
                example: "Invalid number, network errors, insufficient balance",
              },
            ].map((faq, i) => (
              <div
                key={i}
                className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 backdrop-blur hover:border-slate-600/50 hover:bg-slate-800/70 transition-all duration-300 group animate-fade-in"
                style={{ animationDelay: `${1400 + i * 100}ms` }}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                    {faq.icon}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-white mb-2 group-hover:text-primary-300 transition-colors">
                      {faq.title}
                    </h4>
                    <p className="text-sm text-primary-100 mb-3 font-light">
                      {faq.desc}
                    </p>
                    <div className="text-xs text-primary-200 bg-primary-950/50 rounded p-3 font-mono group-hover:text-primary-100 transition-colors">
                      {faq.example}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Final CTA */}
        <div className="max-w-7xl mx-auto px-6 mb-16">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-primary-600 via-purple-600 to-blue-600 p-12 shadow-2xl">
            {/* Animated background elements */}
            <div className="absolute inset-0 opacity-30">
              <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full mix-blend-overlay filter blur-3xl animate-pulse"></div>
            </div>

            {/* Content */}
            <div className="relative z-10 text-center max-w-2xl mx-auto">
              <h3 className="text-4xl md:text-5xl font-black text-white mb-4">
                Ready to accelerate your payment operations?
              </h3>
              <p className="text-lg text-white/90 mb-8 font-light">
                Move from manual reconciliation to real-time automation. Launch
                your first batch in minutes.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={() => navigate("/batches")}
                  className="bg-white text-primary-600 hover:bg-slate-50 font-bold py-4 px-8 rounded-xl transition-all duration-300 hover:shadow-2xl hover:scale-105 transform"
                >
                  Create Your First Batch →
                </button>
                <button
                  onClick={() => navigate("/reports")}
                  className="bg-white/20 hover:bg-white/30 text-white font-bold py-4 px-8 rounded-xl transition-all duration-300 border border-white/30 backdrop-blur"
                >
                  View Sample Reports
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Spacing */}
        <div className="h-12"></div>
      </div>
    </div>
  );
}
