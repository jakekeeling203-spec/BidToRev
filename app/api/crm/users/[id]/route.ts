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

  const body = await request.json().catch(() => null) as { name?: string; email?: string; phone?: string; role?: string; isActive?: boolean } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Team member name is required" }, { status: 400 });
  if (!body.email?.trim()) return NextResponse.json({ error: "Team member email is required" }, { status: 400 });
  if (body.role && !["STAFF", "TECHNICIAN", "ADMINISTRATOR"].includes(body.role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const user = await prisma.user.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!user) return NextResponse.json({ error: "Team member not found in this company" }, { status: 404 });

  await prisma.user.update({
    where: { tenantId_id: { tenantId, id } },
    data: {
      name: body.name.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim() || null,
      ...(body.role ? { role: body.role as "STAFF" | "TECHNICIAN" | "ADMINISTRATOR" } : {}),
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can deactivate team members" }, { status: 403 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const user = await prisma.user.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!user) return NextResponse.json({ error: "Team member not found in this company" }, { status: 404 });

  await prisma.user.update({ where: { tenantId_id: { tenantId, id } }, data: { isActive: false } });

  return NextResponse.json({ success: true });
}
