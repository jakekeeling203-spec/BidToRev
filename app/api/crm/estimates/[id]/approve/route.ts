import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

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

  const body = await request.json().catch(() => null) as { signatureName?: string; signatureImage?: string; scheduledAt?: string } | null;
  if (!body?.signatureName?.trim()) return NextResponse.json({ error: "A printed name is required" }, { status: 400 });
  if (!body.signatureImage?.startsWith("data:image/png;base64,") || body.signatureImage.length > 2_000_000) {
    return NextResponse.json({ error: "A drawn signature is required" }, { status: 400 });
  }

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const estimate = await prisma.estimate.findFirst({
    where: { tenantId, id },
    select: { id: true, status: true, customerId: true, title: true, address: true, notes: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true, services: { select: { id: true } } },
  });
  if (!estimate) return NextResponse.json({ error: "Estimate not found in this company" }, { status: 404 });
  if (estimate.status !== "DRAFT" && estimate.status !== "SENT") return NextResponse.json({ error: "This estimate has already been approved or declined" }, { status: 409 });

  const job = await prisma.job.create({
    data: {
      tenantId,
      customerId: estimate.customerId,
      title: estimate.title,
      address: estimate.address,
      notes: estimate.notes,
      services: { connect: estimate.services.map((service) => ({ id: service.id })) },
      oneTimeQuoteCents: estimate.oneTimeQuoteCents,
      quarterlyQuoteCents: estimate.quarterlyQuoteCents,
      biAnnualQuoteCents: estimate.biAnnualQuoteCents,
      annualQuoteCents: estimate.annualQuoteCents,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      status: "SCHEDULED",
    },
    select: { id: true },
  });

  await prisma.estimate.update({
    where: { tenantId_id: { tenantId, id } },
    data: { status: "APPROVED", jobId: job.id, signatureName: body.signatureName.trim(), signatureImage: body.signatureImage, approvedAt: new Date() },
  });

  return NextResponse.json({ success: true, jobId: job.id });
}
