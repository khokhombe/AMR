import { Router, Response } from "express";
import { authenticate, AuthRequest } from "@/middleware/auth";
import { asyncHandler, AppError } from "@/utils/errors";
import { SubscriptionService } from "@/services/subscription-service";
import { SubscriptionPlan } from "@prisma/client";

const router = Router();

/**
 * GET /api/subscriptions/plans
 * Get all available subscription plans (public endpoint)
 */
router.get(
  "/plans",
  asyncHandler(async (req: Request, res: Response) => {
    const plans = await SubscriptionService.getAllPlans();
    res.json({ success: true, data: { plans } });
  }),
);

/**
 * GET /api/subscriptions/plans/:plan
 * Get details for a specific plan
 */
router.get(
  "/plans/:plan",
  asyncHandler(async (req: Request, res: Response) => {
    const { plan } = req.params;
    const upperPlan = plan.toUpperCase() as SubscriptionPlan;

    if (!Object.values(SubscriptionPlan).includes(upperPlan)) {
      throw new AppError(400, `Invalid plan: ${plan}. Valid plans: ${Object.values(SubscriptionPlan).join(", ")}`);
    }

    const planDetails = await SubscriptionService.getPlanDetails(upperPlan);
    res.json({ success: true, data: { plan: planDetails } });
  }),
);

/**
 * GET /api/subscriptions/current
 * Get current user's subscription
 */
router.get(
  "/current",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const subscription = await SubscriptionService.getSubscription(organizationId);
    res.json({ success: true, data: { subscription } });
  }),
);

/**
 * POST /api/subscriptions/upgrade
 * Upgrade subscription plan
 */
router.post(
  "/upgrade",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const { newPlan } = req.body;

    if (!newPlan) {
      throw new AppError(400, "newPlan is required");
    }

    const upperPlan = newPlan.toUpperCase() as SubscriptionPlan;
    if (!Object.values(SubscriptionPlan).includes(upperPlan)) {
      throw new AppError(400, `Invalid plan: ${newPlan}. Valid plans: ${Object.values(SubscriptionPlan).join(", ")}`);
    }

    // Check current plan
    const currentSub = await SubscriptionService.getSubscription(organizationId);
    if (currentSub.currentPlan === upperPlan) {
      throw new AppError(400, `Already on ${upperPlan} plan`);
    }

    // Determine if upgrade or downgrade
    const planOrder: Record<string, number> = { FREE: 0, PROFESSIONAL: 1, ENTERPRISE: 2 };
    const isUpgrade = (planOrder[upperPlan] || 0) > (planOrder[currentSub.currentPlan] || 0);

    if (isUpgrade) {
      const updated = await SubscriptionService.upgradePlan(organizationId, upperPlan);
      res.json({
        success: true,
        data: {
          subscription: updated,
          message: `Successfully upgraded to ${upperPlan} plan`,
        },
      });
    } else {
      const updated = await SubscriptionService.downgradePlan(organizationId, upperPlan);
      res.json({
        success: true,
        data: {
          subscription: updated,
          message: `Downgrade to ${upperPlan} will take effect at end of billing period`,
        },
      });
    }
  }),
);

/**
 * POST /api/subscriptions/checkout
 * Create checkout session (returns plan info for now, Stripe integration later)
 */
router.post(
  "/checkout",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { plan } = req.body;
    if (!plan) {
      throw new AppError(400, "plan is required");
    }

    const upperPlan = plan.toUpperCase() as SubscriptionPlan;
    if (!Object.values(SubscriptionPlan).includes(upperPlan)) {
      throw new AppError(400, `Invalid plan: ${plan}`);
    }

    const planDetails = await SubscriptionService.getPlanDetails(upperPlan);

    // In a real implementation, this would create a Stripe checkout session
    // For now, return plan info and a placeholder
    res.json({
      success: true,
      data: {
        checkoutSessionId: `checkout_${Date.now()}`,
        plan: upperPlan,
        amount: planDetails.price,
        currency: "USD",
        checkoutUrl: null, // Will be set when Stripe is integrated
        message: `Checkout for ${upperPlan} plan - $${planDetails.price}/month`,
      },
    });
  }),
);

/**
 * POST /api/subscriptions/cancel
 * Cancel subscription
 */
router.post(
  "/cancel",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const updated = await SubscriptionService.cancelSubscription(organizationId);
    res.json({
      success: true,
      data: {
        subscription: updated,
        message: "Subscription canceled. You will retain access until the end of the billing period.",
      },
    });
  }),
);

/**
 * POST /api/subscriptions/reactivate
 * Reactivate canceled subscription
 */
router.post(
  "/reactivate",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const updated = await SubscriptionService.reactivateSubscription(organizationId);
    res.json({
      success: true,
      data: {
        subscription: updated,
        message: "Subscription reactivated successfully",
      },
    });
  }),
);

/**
 * GET /api/subscriptions/usage
 * Get usage history
 */
router.get(
  "/usage",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const months = parseInt(req.query.months as string) || 12;
    const usage = await SubscriptionService.getUsageHistory(organizationId, months);
    const current = await SubscriptionService.checkUsageLimit(organizationId);

    res.json({
      success: true,
      data: {
        current: {
          ...current,
          percentUsed: current.percentageUsed,
          isOverLimit: !current.withinLimit,
          isNearLimit: current.percentageUsed >= 80 && current.percentageUsed < 100,
        },
        history: usage.map((u) => ({
          year: u.year,
          month: u.month,
          transactionCount: u.transactionCount,
          totalAmount: u.totalAmount.toNumber(),
        })),
      },
    });
  }),
);

/**
 * GET /api/subscriptions/usage/check
 * Check current usage against limits
 */
router.get(
  "/usage/check",
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const organizationId = req.organizationId!;
    const usage = await SubscriptionService.checkUsageLimit(organizationId);
    res.json({ success: true, data: usage });
  }),
);

export default router;
