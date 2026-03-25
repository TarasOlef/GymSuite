import Stripe from "stripe";

export namespace StripeTypes {
  export interface CheckoutMetadata {
    userId: string;
    routineId?: string; // Optional if we just want a global PRO unlock
    planType: "gymsuite_one_time";
  }

  export type WebhookEvent = Stripe.Event;
  export type SessionCompletedPayload = Stripe.Checkout.Session;
}
