import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
}

export async function GET() {
  const { userId, orgId } = await auth();

  if (!userId || !orgId) {
    return NextResponse.json({ error: "Authentication and an active organization are required" }, { status: 401 });
  }

  const organization = await (await clerkClient()).organizations.getOrganization({ organizationId: orgId });
  const tenant = await prisma.tenant.upsert({
    where: { clerkOrgId: orgId },
    create: { clerkOrgId: orgId, name: organization.name, slug: tenantSlug(orgId) },
    update: { name: organization.name },
    select: { tenantId: true, name: true },
  });

  const [customers, jobs, agreements, services] = await Promise.all([
    prisma.customer.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, phone: true, email: true, status: true, addressLine1: true, city: true, state: true, postalCode: true, cardOnFileStatus: true },
    }),
    prisma.job.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
      select: { id: true, customerId: true, title: true, address: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true, scheduledAt: true, status: true, assignedTo: { select: { name: true } }, customer: { select: { name: true } }, services: { select: { id: true, name: true } } },
    }),
    prisma.signedAgreement.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, customerId: true, jobId: true, servicePlan: true, amountCents: true, status: true, paymentStatus: true, updatedAt: true, customer: { select: { name: true } } },
    }),
    prisma.service.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true },
    }),
  ]);

  return NextResponse.json({ tenant, customers, jobs, agreements, services, isEmpty: customers.length === 0 && jobs.length === 0 });
}
