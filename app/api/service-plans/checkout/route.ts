import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { customerWhere, jobWhere } from "@/lib/tenant";
import { getStripeClient } from "@/lib/stripe";

const plans = {
  one_time: { name: "One-time clean", amountCents: 180, intervalMonths: null },
  annual: { name: "Annual maintenance", amountCents: 420, intervalMonths: 12 },
  biannual: { name: "Biannual maintenance", amountCents: 720, intervalMonths: 6 },
} as const;

type PlanKey = keyof typeof plans;

export async function POST(request: Request) {
  const { userId, orgId } = await auth();

  if (!userId || !orgId) {
    return NextResponse.json({ error: "Authentication and an active organization are required" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { customerId?: string; jobId?: string; planKey?: string; signatureName?: string; accepted?: boolean } | null;
  const { customerId, jobId, planKey, signatureName, accepted } = body ?? {};

  if (!customerId || !jobId || !planKey || !signatureName?.trim() || accepted !== true) {
    return NextResponse.json({ error: "Customer, completed job, plan, signature, and acceptance are required" }, { status: 400 });
  }

  const plan = plans[planKey as PlanKey];
  if (!plan) {
    return NextResponse.json({ error: "Invalid service plan" }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({ where: { clerkOrgId: orgId }, select: { tenantId: true } });
  if (!tenant) {
    return NextResponse.json({ error: "Organization is not connected to a CRM tenant" }, { status: 403 });
  }

  const [customer, job] = await Promise.all([
    prisma.customer.findFirst({ where: customerWhere(tenant.tenantId, { id: customerId }), select: { id: true, stripeCustomerId: true } }),
    prisma.job.findFirst({ where: jobWhere(tenant.tenantId, { id: jobId, customerId, status: "COMPLETED" }), select: { id: true } }),
  ]);

  if (!customer || !job) {
    return NextResponse.json({ error: "Completed job or customer not found in this organization" }, { status: 404 });
  }

  if (!customer.stripeCustomerId) {
    return NextResponse.json({ error: "Save a card for this customer before purchasing a service plan" }, { status: 409 });
  }

  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.create({
    amount: plan.amountCents,
    currency: "usd",
    customer: customer.stripeCustomerId,
    setup_future_usage: "off_session",
    metadata: { tenantId: tenant.tenantId, customerId, jobId, planKey },
  });

  const agreement = await prisma.signedAgreement.create({
    data: {
      tenantId: tenant.tenantId,
      customerId,
      jobId,
      servicePlan: plan.name,
      amountCents: plan.amountCents,
      signatureName: signatureName.trim(),
      signedAt: new Date(),
      status: "SIGNED",
      paymentStatus: "REQUIRES_ACTION",
      stripePaymentIntentId: paymentIntent.id,
      notes: plan.intervalMonths ? `Next service interval: ${plan.intervalMonths} months` : "One-time service plan",
    },
    select: { id: true, servicePlan: true, amountCents: true, paymentStatus: true },
  });

  return NextResponse.json({ agreement, paymentIntentId: paymentIntent.id, clientSecret: paymentIntent.client_secret });
}
