import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { customerWhere } from "@/lib/tenant";
import { scheduleNextRecurringVisit } from "@/lib/billing-webhook";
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

  const body = await request.json().catch(() => null) as ({ status?: string; customerId?: string } & Partial<Record<`${QuoteField}Amount`, string>> & { serviceIds?: string[]; address?: string; scheduledAt?: string; notes?: string; assignedToId?: string }) | null;
  if (!body) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true, customerId: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  const SIMPLE_STATUSES = ["IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
  if (body.status && (SIMPLE_STATUSES as readonly string[]).includes(body.status)) {
    const status = body.status as (typeof SIMPLE_STATUSES)[number];
    await prisma.job.update({
      where: { tenantId_id: { tenantId, id } },
      data: { status, ...(status === "COMPLETED" ? { completedAt: new Date() } : {}) },
    });
    if (status === "COMPLETED") await scheduleNextRecurringVisit(tenantId, id);
    return NextResponse.json({ success: true });
  }

  if (!body.serviceIds?.length) return NextResponse.json({ error: "Select at least one service" }, { status: 400 });
  if (!body.address?.trim()) return NextResponse.json({ error: "Job address is required" }, { status: 400 });

  const quoteCents: Partial<Record<QuoteField, number | null>> = {};
  for (const field of QUOTE_FIELDS) {
    const parsed = parseQuoteCents(body[`${field}Amount`]);
    if (parsed === INVALID) return NextResponse.json({ error: "Quotes must be valid, non-negative amounts" }, { status: 400 });
    quoteCents[field] = parsed;
  }
  if (QUOTE_FIELDS.every((field) => quoteCents[field] === null)) {
    return NextResponse.json({ error: "Enter a price for at least one interval" }, { status: 400 });
  }

  const customer = await prisma.customer.findFirst({ where: customerWhere(tenantId, { id: job.customerId }), select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found in this company" }, { status: 404 });

  const services = await prisma.service.findMany({ where: { tenantId, id: { in: body.serviceIds } }, select: { id: true, name: true } });
  if (services.length !== body.serviceIds.length) return NextResponse.json({ error: "One or more selected services were not found in this company" }, { status: 404 });

  if (body.assignedToId) {
    const assignee = await prisma.user.findFirst({ where: { tenantId, id: body.assignedToId }, select: { id: true } });
    if (!assignee) return NextResponse.json({ error: "Selected team member was not found in this company" }, { status: 404 });
  }

  await prisma.job.update({
    where: { tenantId_id: { tenantId, id } },
    data: {
      title: services.map((service) => service.name).join(", "),
      address: body.address.trim(),
      assignedToId: body.assignedToId || null,
      services: { set: services.map((service) => ({ id: service.id })) },
      oneTimeQuoteCents: quoteCents.oneTimeQuote,
      quarterlyQuoteCents: quoteCents.quarterlyQuote,
      biAnnualQuoteCents: quoteCents.biAnnualQuote,
      annualQuoteCents: quoteCents.annualQuote,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      notes: body.notes?.trim() || "",
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can delete jobs" }, { status: 403 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  // Unlink (not delete) any invoices/estimates tied to this job first — they stay on the customer's record.
  // Done as separate updates rather than a DB-level onDelete: SetNull because the FK here is compound
  // ([tenantId, jobId]) and Postgres's SET NULL would try to null out tenantId too, which isn't nullable.
  await prisma.$transaction([
    prisma.signedAgreement.updateMany({ where: { tenantId, jobId: id }, data: { jobId: null } }),
    prisma.estimate.updateMany({ where: { tenantId, jobId: id }, data: { jobId: null } }),
    prisma.job.delete({ where: { tenantId_id: { tenantId, id } } }),
  ]);

  return NextResponse.json({ success: true });
}
