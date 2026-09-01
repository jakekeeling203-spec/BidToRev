import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";

export async function POST(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { tenantId }, select: { stripeSecretKey: true, stripeWebhookSecret: true } });

  if (!tenant) {
    return NextResponse.json({ error: "Unknown company" }, { status: 404 });
  }

  if (!tenant.stripeSecretKey || !tenant.stripeWebhookSecret) {
    return NextResponse.json({ error: "Stripe webhook is not configured for this company" }, { status: 400 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 400 });
  }

  const stripe = getStripeClient(tenant.stripeSecretKey);
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, tenant.stripeWebhookSecret);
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
