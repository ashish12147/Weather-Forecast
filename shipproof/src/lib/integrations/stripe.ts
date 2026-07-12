/**
 * Stripe billing for ShipProof itself (placeholder).
 *
 * Planned implementation for selling audits/subscriptions:
 *  1. Create Products/Prices in Stripe (one-off audit, agency subscription).
 *  2. Server route POST /api/billing/checkout creates a Checkout Session
 *     (mode: payment|subscription) and redirects.
 *  3. Webhook route POST /api/webhooks/stripe verifies the signature with
 *     STRIPE_WEBHOOK_SECRET and flips entitlement flags in the database.
 *  4. Gate agency mode / unlimited audits on the entitlement.
 *
 * Requires: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (server-side only),
 * NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY (client).
 */
export const stripeIntegration = {
  id: "stripe",
  label: "Stripe billing",
  configured: false as const,
  description: "Sell one-off audits and agency subscriptions.",

  async createCheckoutSession(_priceId: string): Promise<{ url: string }> {
    throw new Error(
      "Stripe not configured. Set STRIPE_SECRET_KEY and implement createCheckoutSession() — see the notes in this file."
    );
  },
};
