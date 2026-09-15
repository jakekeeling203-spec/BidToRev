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
    select: { tenantId: true, name: true, phone: true, email: true, addressLine1: true, city: true, state: true, postalCode: true, website: true, defaultPaymentTermsDays: true },
  });

  const [customers, jobs, agreements, services, users, estimates] = await Promise.all([
    prisma.customer.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, phone: true, email: true, status: true, addressLine1: true, city: true, state: true, postalCode: true, cardOnFileStatus: true, tags: true, leadSource: true },
    }),
    prisma.job.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
      select: { id: true, customerId: true, title: true, address: true, notes: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true, scheduledAt: true, status: true, assignedToId: true, recurringSourceId: true, reminderSentAt: true, assignedTo: { select: { name: true } }, customer: { select: { name: true, email: true } }, services: { select: { id: true, name: true } }, photos: { select: { id: true, url: true, caption: true, createdAt: true }, orderBy: { createdAt: "desc" } } },
    }),
    prisma.signedAgreement.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, customerId: true, jobId: true, servicePlan: true, interval: true, amountCents: true, status: true, paymentStatus: true, sentAt: true, dueDate: true, signatureName: true, signatureImage: true, signedAt: true, notes: true, updatedAt: true, customer: { select: { name: true } } },
    }),
    prisma.service.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true },
    }),
    prisma.user.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true },
    }),
    prisma.estimate.findMany({
      where: { tenantId: tenant.tenantId },
      orderBy: { createdAt: "desc" },
      select: { id: true, customerId: true, title: true, address: true, notes: true, status: true, jobId: true, oneTimeQuoteCents: true, quarterlyQuoteCents: true, biAnnualQuoteCents: true, annualQuoteCents: true, customer: { select: { name: true } }, services: { select: { id: true, name: true } }, createdAt: true },
    }),
  ]);

  return NextResponse.json({ tenant, customers, jobs, agreements, services, users, estimates, isEmpty: customers.length === 0 && jobs.length === 0 });
}
