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

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const estimate = await prisma.estimate.findFirst({ where: { tenantId, id }, select: { id: true, status: true } });
  if (!estimate) return NextResponse.json({ error: "Estimate not found in this company" }, { status: 404 });
  if (estimate.status !== "DRAFT" && estimate.status !== "SENT") return NextResponse.json({ error: "This estimate has already been approved or declined" }, { status: 409 });

  await prisma.estimate.update({ where: { tenantId_id: { tenantId, id } }, data: { status: "DECLINED", declinedAt: new Date() } });

  return NextResponse.json({ success: true });
}
