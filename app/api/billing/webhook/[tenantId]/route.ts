import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { handleStripeBillingEvent } from "@/lib/billing-webhook";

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

  await handleStripeBillingEvent(event);

  return NextResponse.json({ received: true });
}
