import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { customerWhere } from "@/lib/tenant";

const QUOTE_FIELDS = ["oneTimeQuote", "quarterlyQuote", "biAnnualQuote", "annualQuote"] as const;
type QuoteField = (typeof QUOTE_FIELDS)[number];

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
}

const INVALID = Symbol("invalid");

function parseQuoteCents(value: string | undefined): number | null | typeof INVALID {
  if (value === undefined || value.trim() === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return INVALID;
  return Math.round(amount * 100);
}

async function getTenantId(orgId: string) {
  const organization = await (await clerkClient()).organizations.getOrganization({ organizationId: orgId });
  const tenant = await prisma.tenant.upsert({
    where: { clerkOrgId: orgId },
    create: { clerkOrgId: orgId, name: organization.name, slug: tenantSlug(orgId) },
    update: { name: organization.name },
    select: { tenantId: true },
  });
  return tenant.tenantId;
}

export async function POST(request: Request) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as ({ customerId?: string; serviceIds?: string[]; address?: string; notes?: string } & Partial<Record<`${QuoteField}Amount`, string>>) | null;
  if (!body?.customerId || !body.serviceIds?.length) return NextResponse.json({ error: "Customer and at least one service are required" }, { status: 400 });
  if (!body.address?.trim()) return NextResponse.json({ error: "Estimate address is required" }, { status: 400 });

  const quoteCents: Partial<Record<QuoteField, number | null>> = {};
  for (const field of QUOTE_FIELDS) {
    const parsed = parseQuoteCents(body[`${field}Amount`]);
    if (parsed === INVALID) return NextResponse.json({ error: "Quotes must be valid, non-negative amounts" }, { status: 400 });
    quoteCents[field] = parsed;
  }
  if (QUOTE_FIELDS.every((field) => quoteCents[field] === null)) {
    return NextResponse.json({ error: "Enter a price for at least one interval" }, { status: 400 });
  }

  const tenantId = await getTenantId(orgId);
  const customer = await prisma.customer.findFirst({ where: customerWhere(tenantId, { id: body.customerId }), select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found in this company" }, { status: 404 });

  const services = await prisma.service.findMany({ where: { tenantId, id: { in: body.serviceIds } }, select: { id: true, name: true } });
  if (services.length !== body.serviceIds.length) return NextResponse.json({ error: "One or more selected services were not found in this company" }, { status: 404 });

  const estimate = await prisma.estimate.create({
    data: {
      tenantId,
      customerId: customer.id,
      title: services.map((service) => service.name).join(", "),
      address: body.address.trim(),
      services: { connect: services.map((service) => ({ id: service.id })) },
      oneTimeQuoteCents: quoteCents.oneTimeQuote,
      quarterlyQuoteCents: quoteCents.quarterlyQuote,
      biAnnualQuoteCents: quoteCents.biAnnualQuote,
      annualQuoteCents: quoteCents.annualQuote,
      notes: body.notes?.trim() || "",
    },
    select: { id: true, title: true },
  });

  return NextResponse.json({ estimate }, { status: 201 });
}

export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await getTenantId(orgId);
  const estimates = await prisma.estimate.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    select: { id: true, customerId: true, title: true, address: true, notes: true, status: true, jobId: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true, customer: { select: { name: true } }, services: { select: { id: true, name: true } }, createdAt: true },
  });
  return NextResponse.json({ estimates });
}
