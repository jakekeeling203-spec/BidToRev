import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { isOrgAdmin } from "@/lib/clerk-tenant";

const QUOTE_FIELDS = ["oneTimeQuote", "quarterlyQuote", "biAnnualQuote", "annualQuote"] as const;
type QuoteField = (typeof QUOTE_FIELDS)[number];

const INVALID = Symbol("invalid");

function parseQuoteCents(value: string | undefined): number | null | typeof INVALID {
  if (value === undefined || value.trim() === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return INVALID;
  return Math.round(amount * 100);
}

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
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

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as ({ serviceIds?: string[]; address?: string; notes?: string } & Partial<Record<`${QuoteField}Amount`, string>>) | null;
  if (!body?.serviceIds?.length) return NextResponse.json({ error: "Select at least one service" }, { status: 400 });
  if (!body.address?.trim()) return NextResponse.json({ error: "Estimate address is required" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const estimate = await prisma.estimate.findFirst({ where: { tenantId, id }, select: { id: true, status: true } });
  if (!estimate) return NextResponse.json({ error: "Estimate not found in this company" }, { status: 404 });
  if (estimate.status !== "DRAFT" && estimate.status !== "SENT") return NextResponse.json({ error: "Only draft or sent estimates can be edited" }, { status: 409 });

  const quoteCents: Partial<Record<QuoteField, number | null>> = {};
  for (const field of QUOTE_FIELDS) {
    const parsed = parseQuoteCents(body[`${field}Amount`]);
    if (parsed === INVALID) return NextResponse.json({ error: "Quotes must be valid, non-negative amounts" }, { status: 400 });
    quoteCents[field] = parsed;
  }
  if (QUOTE_FIELDS.every((field) => quoteCents[field] === null)) {
    return NextResponse.json({ error: "Enter a price for at least one interval" }, { status: 400 });
  }

  const services = await prisma.service.findMany({ where: { tenantId, id: { in: body.serviceIds } }, select: { id: true, name: true } });
  if (services.length !== body.serviceIds.length) return NextResponse.json({ error: "One or more selected services were not found in this company" }, { status: 404 });

  await prisma.estimate.update({
    where: { tenantId_id: { tenantId, id } },
    data: {
      title: services.map((service) => service.name).join(", "),
      address: body.address.trim(),
      services: { set: services.map((service) => ({ id: service.id })) },
      oneTimeQuoteCents: quoteCents.oneTimeQuote,
      quarterlyQuoteCents: quoteCents.quarterlyQuote,
      biAnnualQuoteCents: quoteCents.biAnnualQuote,
      annualQuoteCents: quoteCents.annualQuote,
      notes: body.notes?.trim() || "",
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can delete estimates" }, { status: 403 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const estimate = await prisma.estimate.findFirst({ where: { tenantId, id }, select: { id: true, status: true } });
  if (!estimate) return NextResponse.json({ error: "Estimate not found in this company" }, { status: 404 });
  if (estimate.status === "APPROVED") return NextResponse.json({ error: "This estimate has already become a job and can't be deleted" }, { status: 409 });

  await prisma.estimate.delete({ where: { tenantId_id: { tenantId, id } } });

  return NextResponse.json({ success: true });
}
