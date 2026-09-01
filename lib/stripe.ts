import Stripe from "stripe";

export function getStripeClient(secretKey: string) {
  if (!secretKey) {
    throw new Error("Stripe is not connected for this company yet");
  }

  return new Stripe(secretKey);
}
