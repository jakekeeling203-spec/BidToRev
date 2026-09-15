import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { handleStripeBillingEvent } from "@/lib/billing-webhook";

export async function POST(request: Request) {
  const platformSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!platformSecretKey || !webhookSecret) {
    return NextResponse.json({ error: "Stripe Connect webhook is not configured" }, { status: 400 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 400 });
  }

  const stripe = getStripeClient(platformSecretKey);
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
  }

  await handleStripeBillingEvent(event);

  return NextResponse.json({ received: true });
}
