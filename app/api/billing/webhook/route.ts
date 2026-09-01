import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";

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

  if (event.type === "setup_intent.succeeded") {
    const setupIntent = event.data.object as Stripe.SetupIntent;
    const paymentMethodId = typeof setupIntent.payment_method === "string" ? setupIntent.payment_method : setupIntent.payment_method?.id;
    const stripeCustomerId = typeof setupIntent.customer === "string" ? setupIntent.customer : setupIntent.customer?.id;

    if (stripeCustomerId && paymentMethodId) {
      await prisma.customer.update({
        where: { stripeCustomerId },
        data: { defaultPaymentMethodId: paymentMethodId, cardOnFileStatus: "READY" },
      });
    }
  }

  if (event.type === "setup_intent.setup_failed") {
    const setupIntent = event.data.object as Stripe.SetupIntent;
    const stripeCustomerId = typeof setupIntent.customer === "string" ? setupIntent.customer : setupIntent.customer?.id;

    if (stripeCustomerId) {
      await prisma.customer.update({
        where: { stripeCustomerId },
        data: { cardOnFileStatus: "FAILED" },
      });
    }
  }

  if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    await prisma.signedAgreement.updateMany({
      where: { stripePaymentIntentId: paymentIntent.id },
      data: { paymentStatus: event.type === "payment_intent.succeeded" ? "SUCCEEDED" : "FAILED" },
    });
  }

  return NextResponse.json({ received: true });
}
