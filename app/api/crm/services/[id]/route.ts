import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { isOrgAdmin } from "@/lib/clerk-tenant";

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

  const body = await request.json().catch(() => null) as { name?: string; description?: string } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Service name is required" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const service = await prisma.service.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!service) return NextResponse.json({ error: "Service not found in this company" }, { status: 404 });

  await prisma.service.update({
    where: { tenantId_id: { tenantId, id } },
    data: { name: body.name.trim(), description: body.description?.trim() || null },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can delete services" }, { status: 403 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const service = await prisma.service.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!service) return NextResponse.json({ error: "Service not found in this company" }, { status: 404 });

  await prisma.service.delete({ where: { tenantId_id: { tenantId, id } } });

  return NextResponse.json({ success: true });
}
