import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { jobWhere } from "@/lib/tenant";

const INTERVALS = {
  oneTime: { field: "oneTimeQuoteCents", label: "One time" },
  quarterly: { field: "quarterlyQuoteCents", label: "Quarterly" },
  biAnnual: { field: "biAnnualQuoteCents", label: "Biannual" },
  annual: { field: "annualQuoteCents", label: "Annual" },
} as const;

type IntervalKey = keyof typeof INTERVALS;

const BILLING_FREQUENCY: Record<IntervalKey, "ONE_TIME" | "QUARTERLY" | "BI_ANNUAL" | "ANNUAL"> = {
  oneTime: "ONE_TIME",
  quarterly: "QUARTERLY",
  biAnnual: "BI_ANNUAL",
  annual: "ANNUAL",
};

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

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as { interval?: string; dueDate?: string } | null;
  const intervalConfig = body?.interval ? INTERVALS[body.interval as IntervalKey] : undefined;
  if (!intervalConfig) return NextResponse.json({ error: "Invalid quote interval" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({
    where: jobWhere(tenantId, { id, status: "COMPLETED" }),
    select: { id: true, customerId: true, title: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true },
  });
  if (!job) return NextResponse.json({ error: "Completed job not found in this company" }, { status: 404 });

  const amountCents = job[intervalConfig.field];
  if (amountCents === null) return NextResponse.json({ error: "This job was not quoted for that interval" }, { status: 400 });

  const tenant = await prisma.tenant.findUnique({ where: { tenantId }, select: { defaultPaymentTermsDays: true } });
  const termsDays = tenant?.defaultPaymentTermsDays ?? 14;
  const dueDate = body?.dueDate ? new Date(body.dueDate) : new Date(Date.now() + termsDays * 24 * 60 * 60 * 1000);

  const agreement = await prisma.signedAgreement.create({
    data: {
      tenantId,
      customerId: job.customerId,
      jobId: job.id,
      servicePlan: `${job.title} · ${intervalConfig.label}`,
      interval: BILLING_FREQUENCY[body!.interval as IntervalKey],
      amountCents,
      sentAt: new Date(),
      dueDate,
      status: "PENDING",
      paymentStatus: "NOT_STARTED",
      notes: `${intervalConfig.label} invoice`,
    },
    select: { id: true, servicePlan: true, amountCents: true, interval: true, dueDate: true },
  });

  return NextResponse.json({ agreement }, { status: 201 });
}
