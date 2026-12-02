/**
 * Stripe webhook handler stub
 * Not implemented yet
 */

export const stripeWebhookHandler = {
  handleEvent: async (event: any) => {
    console.log("[STUB] Stripe webhook event:", event.type);
    return { processed: true };
  },
};
