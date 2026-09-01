import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { customerWhere, jobWhere } from "@/lib/tenant";
import { resolveTenantStripeContext } from "@/lib/tenant-stripe";

const INTERVALS = {
  oneTime: { field: "oneTimeQuoteCents", label: "One time" },
  quarterly: { field: "quarterlyQuoteCents", label: "Quarterly" },
  biAnnual: { field: "biAnnualQuoteCents", label: "Biannual" },
  annual: { field: "annualQuoteCents", label: "Annual" },
} as const;

type IntervalKey = keyof typeof INTERVALS;

export async function POST(request: Request) {
  const { userId, orgId } = await auth();

  if (!userId || !orgId) {
    return NextResponse.json({ error: "Authentication and an active organization are required" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { customerId?: string; jobId?: string; interval?: string; signatureName?: string; signatureImage?: string; accepted?: boolean } | null;
  const { customerId, jobId, interval, signatureName, signatureImage, accepted } = body ?? {};

  if (!customerId || !jobId || !interval || !signatureName?.trim() || accepted !== true) {
    return NextResponse.json({ error: "Customer, completed job, quote, signature, and acceptance are required" }, { status: 400 });
  }

  if (!signatureImage?.startsWith("data:image/png;base64,") || signatureImage.length > 2_000_000) {
    return NextResponse.json({ error: "A drawn signature is required" }, { status: 400 });
  }

  const intervalConfig = INTERVALS[interval as IntervalKey];
  if (!intervalConfig) {
    return NextResponse.json({ error: "Invalid quote interval" }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({ where: { clerkOrgId: orgId }, select: { tenantId: true } });
  if (!tenant) {
    return NextResponse.json({ error: "Organization is not connected to a CRM tenant" }, { status: 403 });
  }

  const stripeContext = await resolveTenantStripeContext(tenant.tenantId);
  if (!stripeContext) {
    return NextResponse.json({ error: "Connect Stripe in Payments settings before collecting payment" }, { status: 409 });
  }

  const { client: stripe, options } = stripeContext;

  const [customer, job] = await Promise.all([
    prisma.customer.findFirst({ where: customerWhere(tenant.tenantId, { id: customerId }), select: { id: true, name: true, email: true, stripeCustomerId: true } }),
    prisma.job.findFirst({
      where: jobWhere(tenant.tenantId, { id: jobId, customerId, status: "COMPLETED" }),
      select: { id: true, title: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true },
    }),
  ]);

  if (!customer || !job) {
    return NextResponse.json({ error: "Completed job or customer not found in this organization" }, { status: 404 });
  }

  const amountCents = job[intervalConfig.field];
  if (amountCents === null) {
    return NextResponse.json({ error: "This job was not quoted for that interval" }, { status: 400 });
  }

  let stripeCustomerId = customer.stripeCustomerId;
  if (!stripeCustomerId) {
    const stripeCustomer = await stripe.customers.create({
      name: customer.name,
      email: customer.email ?? undefined,
      metadata: { tenantId: tenant.tenantId, customerId: customer.id },
    }, options);
    stripeCustomerId = stripeCustomer.id;
    await prisma.customer.update({ where: { tenantId_id: { tenantId: tenant.tenantId, id: customer.id } }, data: { stripeCustomerId } });
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: "usd",
    customer: stripeCustomerId,
    setup_future_usage: "off_session",
    automatic_payment_methods: { enabled: true },
    metadata: { tenantId: tenant.tenantId, customerId, jobId, interval },
  }, options);

  const agreement = await prisma.signedAgreement.create({
    data: {
      tenantId: tenant.tenantId,
      customerId,
      jobId,
      servicePlan: `${job.title} · ${intervalConfig.label}`,
      amountCents,
      signatureName: signatureName.trim(),
      signatureImage,
      signedAt: new Date(),
      status: "SIGNED",
      paymentStatus: "REQUIRES_ACTION",
      stripePaymentIntentId: paymentIntent.id,
      notes: `${intervalConfig.label} quote`,
    },
    select: { id: true, servicePlan: true, amountCents: true, paymentStatus: true },
  });

  return NextResponse.json({ agreement, paymentIntentId: paymentIntent.id, clientSecret: paymentIntent.client_secret });
}
