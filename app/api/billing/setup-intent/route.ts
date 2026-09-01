import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { customerWhere } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { resolveTenantStripeContext } from "@/lib/tenant-stripe";

export async function POST(request: Request) {
  const { userId, orgId } = await auth();

  if (!userId || !orgId) {
    return NextResponse.json({ error: "Authentication and an active organization are required" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { customerId?: string } | null;
  const customerId = body?.customerId;

  if (!customerId) {
    return NextResponse.json({ error: "customerId is required" }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({ where: { clerkOrgId: orgId }, select: { tenantId: true } });

  if (!tenant) {
    return NextResponse.json({ error: "Organization is not connected to a CRM tenant" }, { status: 403 });
  }

  const stripeContext = await resolveTenantStripeContext(tenant.tenantId);
  if (!stripeContext) {
    return NextResponse.json({ error: "Connect Stripe in Payments settings before saving a card" }, { status: 409 });
  }

  const { client: stripe, options } = stripeContext;

  const customer = await prisma.customer.findFirst({
    where: customerWhere(tenant.tenantId, { id: customerId }),
    select: { id: true, name: true, email: true, stripeCustomerId: true },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const stripeCustomer = customer.stripeCustomerId
    ? await stripe.customers.retrieve(customer.stripeCustomerId, {}, options)
    : await stripe.customers.create({
        name: customer.name,
        email: customer.email ?? undefined,
        metadata: { tenantId: tenant.tenantId, customerId: customer.id },
      }, options);

  if (stripeCustomer.deleted) {
    return NextResponse.json({ error: "The Stripe customer is unavailable" }, { status: 409 });
  }

  if (!customer.stripeCustomerId) {
    await prisma.customer.update({
      where: { tenantId_id: { tenantId: tenant.tenantId, id: customer.id } },
      data: { stripeCustomerId: stripeCustomer.id, cardOnFileStatus: "PENDING" },
    });
  }

  const setupIntent = await stripe.setupIntents.create({
    customer: stripeCustomer.id,
    payment_method_types: ["card"],
    usage: "off_session",
    metadata: { tenantId: tenant.tenantId, customerId: customer.id },
  }, options);

  return NextResponse.json({ clientSecret: setupIntent.client_secret });
}
