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

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as { status?: string } | null;
  if (body?.status !== "COMPLETED") return NextResponse.json({ error: "Unsupported status update" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  await prisma.job.update({ where: { tenantId_id: { tenantId, id } }, data: { status: "COMPLETED", completedAt: new Date() } });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  const linkedAgreement = await prisma.signedAgreement.findFirst({ where: { tenantId, jobId: id }, select: { id: true } });
  if (linkedAgreement) {
    return NextResponse.json({ error: "This job has a service plan on file and can't be deleted" }, { status: 409 });
  }

  await prisma.job.delete({ where: { tenantId_id: { tenantId, id } } });

  return NextResponse.json({ success: true });
}
