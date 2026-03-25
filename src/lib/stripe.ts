import Stripe from "stripe";

/**
 * Server-side Stripe instance
 */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
});

/**
 * Public Stripe helpers
 */
export const STRIPE_PRICES = {
  ONE_TIME_PRO: process.env.STRIPE_PRICE_ID!,
};
