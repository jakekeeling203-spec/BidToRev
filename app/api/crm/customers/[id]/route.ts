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

  const body = await request.json().catch(() => null) as { name?: string; phone?: string; email?: string; addressLine1?: string; city?: string; state?: string; postalCode?: string; status?: string; tags?: string[]; leadSource?: string } | null;
  if (!body?.name?.trim()) return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
  if (body.status && body.status !== "CURRENT" && body.status !== "FORMER") return NextResponse.json({ error: "Invalid customer status" }, { status: 400 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const customer = await prisma.customer.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found in this company" }, { status: 404 });

  await prisma.customer.update({
    where: { tenantId_id: { tenantId, id } },
    data: {
      name: body.name.trim(),
      phone: body.phone?.trim() || null,
      email: body.email?.trim() || null,
      addressLine1: body.addressLine1?.trim() || null,
      city: body.city?.trim() || null,
      state: body.state?.trim() || null,
      postalCode: body.postalCode?.trim() || null,
      tags: (body.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
      leadSource: body.leadSource?.trim() || null,
      ...(body.status ? { status: body.status as "CURRENT" | "FORMER" } : {}),
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can delete customers" }, { status: 403 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const customer = await prisma.customer.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!customer) return NextResponse.json({ error: "Customer not found in this company" }, { status: 404 });

  await prisma.customer.delete({ where: { tenantId_id: { tenantId, id } } });

  return NextResponse.json({ success: true });
}
