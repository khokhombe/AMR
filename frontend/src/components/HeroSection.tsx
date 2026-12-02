import { useNavigate } from "react-router-dom";
import TypewriterHeadline from "@/components/TypewriterHeadline";

interface HeroSectionProps {
  /**
   * Main headline/greeting
   */
  mainHeadline?: string;

  /**
   * Show CTA buttons
   * @default true
   */
  showCTA?: boolean;

  /**
   * Show feature cards below hero
   * @default true
   */
  showFeatures?: boolean;

  /**
   * Custom class for hero container
   */
  containerClassName?: string;
}

/**
 * Hero Section Component
 * Professional hero section with typewriter headline, perfect for landing/dashboard.
 * Includes animated feature cards and CTA buttons.
 */
export default function HeroSection({
  mainHeadline = "Let's accelerate growth.",
  showCTA = true,
  showFeatures = true,
  containerClassName,
}: HeroSectionProps) {
  const navigate = useNavigate();

  const features = [
    {
      icon: "⚡",
      title: "Lightning Fast",
      description: "Process thousands of payments in seconds",
    },
    {
      icon: "🔄",
      title: "Auto Reconciliation",
      description: "Automatic matching and discrepancy detection",
    },
    {
      icon: "📊",
      title: "Real-time Analytics",
      description: "Comprehensive dashboards and reports",
    },
  ];

  return (
    <section className={containerClassName}>
      {/* Hero Content */}
      <div className="relative overflow-hidden">
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 opacity-95" />

        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)`,
            backgroundSize: "50px 50px",
          }}
        />

        {/* Content */}
        <div className="relative z-10 max-w-6xl mx-auto px-6 py-20 md:py-32">
          {/* Greeting Badge */}
          <div className="flex items-center gap-2 mb-8 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20">
              <span className="text-lg">👋</span>
              <span className="text-sm font-semibold text-primary-200">
                Welcome to Mobile Money Reconciliation
              </span>
            </div>
          </div>

          {/* Main Headline */}
          <h1 className="text-5xl md:text-7xl font-black text-white mb-8 tracking-tighter leading-tight max-w-4xl animate-fade-in">
            {mainHeadline}
          </h1>

          {/* Typewriter Headline */}
          <div
            className="mb-10 animate-fade-in"
            style={{ animationDelay: "100ms" }}
          >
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
              textClassName="text-2xl md:text-3xl font-bold text-primary-300 min-h-[60px]"
              cursorClassName="bg-primary-300"
            />
          </div>

          {/* Subheadline */}
          <p
            className="text-lg text-primary-200 max-w-2xl mb-10 leading-relaxed animate-fade-in"
            style={{ animationDelay: "200ms" }}
          >
            Enterprise-grade payment infrastructure for NGOs and businesses in
            Malawi. Process, reconcile, and report with confidence.
          </p>

          {/* CTA Buttons */}
          {showCTA && (
            <div
              className="flex flex-col sm:flex-row gap-4 mb-16 animate-fade-in"
              style={{ animationDelay: "300ms" }}
            >
              <button
                onClick={() => navigate("/dashboard")}
                className="px-8 py-3 bg-white text-primary-700 font-bold rounded-lg hover:bg-primary-50 transition-colors duration-300 shadow-lg hover:shadow-xl"
              >
                Go to Dashboard →
              </button>
              <button
                onClick={() => navigate("/pricing")}
                className="px-8 py-3 bg-primary-600/40 border-2 border-white/30 text-white font-bold rounded-lg hover:bg-primary-600/60 transition-colors duration-300 backdrop-blur-sm"
              >
                View Pricing
              </button>
            </div>
          )}

          {/* Trust Badge */}
          <div
            className="flex items-center gap-8 text-primary-200 text-sm animate-fade-in"
            style={{ animationDelay: "400ms" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">✓</span>
              <span>Secure & Encrypted</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg">✓</span>
              <span>99.9% Uptime</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg">✓</span>
              <span>SOC 2 Compliant</span>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Highlights */}
      {showFeatures && (
        <div className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl p-8 hover:bg-white/10 transition-colors duration-300 animate-fade-in"
                style={{ animationDelay: `${(idx + 5) * 100}ms` }}
              >
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-bold text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-primary-200 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
