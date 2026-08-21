import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { customerWhere } from "@/lib/tenant";

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
}

export async function POST(request: Request) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const body = await request.json().catch(() => null) as { customerId?: string; title?: string; scheduledAt?: string; notes?: string } | null;
  if (!body?.customerId || !body.title?.trim()) return NextResponse.json({ error: "Customer and service are required" }, { status: 400 });

  const organization = await (await clerkClient()).organizations.getOrganization({ organizationId: orgId });
  const tenant = await prisma.tenant.upsert({
    where: { clerkOrgId: orgId },
    create: { clerkOrgId: orgId, name: organization.name, slug: tenantSlug(orgId) },
    update: { name: organization.name },
    select: { tenantId: true },
  });
  const customer = await prisma.customer.findFirst({ where: customerWhere(tenant.tenantId, { id: body.customerId }), select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found in this company" }, { status: 404 });

  const job = await prisma.job.create({
    data: {
      tenantId: tenant.tenantId,
      customerId: customer.id,
      title: body.title.trim(),
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      notes: body.notes?.trim() || "",
    },
    select: { id: true, title: true },
  });

  return NextResponse.json({ job }, { status: 201 });
}
