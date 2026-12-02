import React, { useState, useEffect } from "react";
import { apiClient } from "@/services/api-client";
import clsx from "clsx";

interface Plan {
  id: string;
  name: string;
  price: number;
  monthlyLimit: number;
  features: string[];
  isPopular?: boolean;
}

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<string>("FREE");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);

  useEffect(() => {
    fetchPlans();
    fetchCurrentPlan();
  }, []);

  const fetchPlans = async () => {
    try {
      const data = await apiClient.getSubscriptionPlans();
      setPlans(data.plans || []);
      setLoading(false);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load plans");
      setLoading(false);
    }
  };

  const fetchCurrentPlan = async () => {
    try {
      const data = await apiClient.getCurrentSubscription();
      setCurrentPlan(data.subscription?.plan || "FREE");
    } catch (err) {
      // Silent fail - user might not have subscription yet
    }
  };

  const handleUpgrade = async (planName: string) => {
    if (planName === currentPlan) return;

    setIsUpgrading(true);
    try {
      await apiClient.upgradeSubscription(planName);
      setCurrentPlan(planName);
      // Show success message
      alert(`Successfully upgraded to ${planName}!`);
    } catch (err: any) {
      alert(err.response?.data?.message || "Upgrade failed");
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleCheckout = async (planName: string) => {
    setIsUpgrading(true);
    try {
      await apiClient.createCheckoutSession(planName);
      // In production, redirect to Stripe checkout
      // window.location.href = data.checkoutUrl;
      alert(`Checkout session created for ${planName} plan`);
    } catch (err: any) {
      alert(err.response?.data?.message || "Checkout failed");
    } finally {
      setIsUpgrading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading pricing plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Simple, Transparent Pricing
          </h1>
          <p className="text-xl text-gray-600">
            Choose the perfect plan for your organization's needs
          </p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {/* Plans Grid */}
        <div className="grid md:grid-cols-3 gap-8 mb-12">
          {plans && plans.length > 0 ? (
            plans.map((plan) => (
              <div
                key={plan.id}
                className={clsx(
                  "rounded-lg shadow-lg overflow-hidden transition-transform duration-300 hover:shadow-2xl hover:-translate-y-2",
                  plan.isPopular
                    ? "md:scale-105 bg-gradient-to-br from-blue-600 to-indigo-700 text-white"
                    : "bg-white text-gray-900",
                )}
              >
                {/* Popular Badge */}
                {plan.isPopular && (
                  <div className="bg-yellow-400 text-gray-900 text-center py-2 font-semibold text-sm">
                    MOST POPULAR
                  </div>
                )}

                <div className="p-8">
                  {/* Plan Name */}
                  <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>

                  {/* Price */}
                  <div className="mb-6">
                    <span className="text-5xl font-bold">
                      ${plan.price === 0 ? "0" : plan.price}
                    </span>
                    {plan.price > 0 && <span className="text-lg">/month</span>}
                  </div>

                  {/* Monthly Limit */}
                  <div className="mb-6 pb-6 border-b border-opacity-30 border-gray-300">
                    <p className="text-sm opacity-90">
                      {plan.monthlyLimit === 999999999
                        ? "Unlimited transactions"
                        : `${(plan.monthlyLimit / 1000).toFixed(1)}K transactions/month`}
                    </p>
                  </div>

                  {/* Features */}
                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start">
                        <span
                          className={clsx(
                            "mr-3 mt-1 text-lg",
                            plan.isPopular
                              ? "text-yellow-300"
                              : "text-green-500",
                          )}
                        >
                          ✓
                        </span>
                        <span className="opacity-90">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA Button */}
                  {currentPlan === plan.name ? (
                    <button className="w-full py-3 rounded-lg font-semibold bg-gray-300 text-gray-600 cursor-not-allowed">
                      Current Plan
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        plan.price === 0
                          ? handleUpgrade(plan.name)
                          : handleCheckout(plan.name)
                      }
                      disabled={isUpgrading}
                      className={clsx(
                        "w-full py-3 rounded-lg font-semibold transition-colors duration-200",
                        plan.isPopular
                          ? "bg-yellow-400 text-gray-900 hover:bg-yellow-300"
                          : "bg-blue-600 text-white hover:bg-blue-700",
                        isUpgrading && "opacity-50 cursor-not-allowed",
                      )}
                    >
                      {isUpgrading ? "Processing..." : "Get Started"}
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-3 text-center text-gray-600">
              No plans available
            </div>
          )}
        </div>

        {/* FAQ Section */}
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            Frequently Asked Questions
          </h2>
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">
                Can I change my plan anytime?
              </h3>
              <p className="text-gray-600">
                Yes! You can upgrade or downgrade your plan at any time. Changes
                take effect immediately.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">
                What happens if I exceed my transaction limit?
              </h3>
              <p className="text-gray-600">
                We'll notify you when you reach 80% of your limit. You can
                upgrade anytime or additional transactions may be rejected.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">
                Is there a free trial?
              </h3>
              <p className="text-gray-600">
                Yes! Start with our Free plan and upgrade whenever you're ready.
                No credit card required.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
