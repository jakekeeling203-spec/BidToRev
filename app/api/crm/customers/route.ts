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

  const body = await request.json().catch(() => null) as { name?: string; phone?: string; email?: string; addressLine1?: string; city?: string; state?: string; postalCode?: string; tags?: string[]; leadSource?: string } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Customer name is required" }, { status: 400 });

  const tenantId = await getTenantId(orgId);
  const customer = await prisma.customer.create({
    data: {
      tenantId,
      name: body.name.trim(),
      phone: body.phone?.trim() || null,
      email: body.email?.trim() || null,
      addressLine1: body.addressLine1?.trim() || null,
      city: body.city?.trim() || null,
      state: body.state?.trim() || null,
      postalCode: body.postalCode?.trim() || null,
      tags: (body.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
      leadSource: body.leadSource?.trim() || null,
    },
    select: { id: true, name: true },
  });

  return NextResponse.json({ customer }, { status: 201 });
}

export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await getTenantId(orgId);
  const customers = await prisma.customer.findMany({ where: { tenantId }, orderBy: { name: "asc" }, select: { id: true, name: true, addressLine1: true, city: true, state: true, postalCode: true } });
  return NextResponse.json({ customers });
}
