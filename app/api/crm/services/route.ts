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

export async function POST(request: Request) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as { name?: string; description?: string } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Service name is required" }, { status: 400 });

  const tenantId = await getTenantId(orgId);
  const service = await prisma.service.create({
    data: {
      tenantId,
      name: body.name.trim(),
      description: body.description?.trim() || null,
    },
    select: { id: true, name: true, description: true },
  });

  return NextResponse.json({ service }, { status: 201 });
}

export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await getTenantId(orgId);
  const services = await prisma.service.findMany({ where: { tenantId }, orderBy: { name: "asc" }, select: { id: true, name: true, description: true } });
  return NextResponse.json({ services });
}
