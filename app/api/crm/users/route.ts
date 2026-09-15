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

  const body = await request.json().catch(() => null) as { name?: string; email?: string; phone?: string; role?: string } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Team member name is required" }, { status: 400 });
  if (!body.email?.trim()) return NextResponse.json({ error: "Team member email is required" }, { status: 400 });
  if (body.role && !["STAFF", "TECHNICIAN", "ADMINISTRATOR"].includes(body.role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  const tenantId = await getTenantId(orgId);
  const user = await prisma.user.create({
    data: {
      tenantId,
      name: body.name.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim() || null,
      role: (body.role as "STAFF" | "TECHNICIAN" | "ADMINISTRATOR") ?? "STAFF",
    },
    select: { id: true, name: true, email: true, phone: true, role: true, isActive: true },
  });

  return NextResponse.json({ user }, { status: 201 });
}

export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await getTenantId(orgId);
  const users = await prisma.user.findMany({ where: { tenantId }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } });
  return NextResponse.json({ users });
}
