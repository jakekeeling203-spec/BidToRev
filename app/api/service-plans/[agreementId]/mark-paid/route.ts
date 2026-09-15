import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { signedAgreementWhere } from "@/lib/tenant";
import { scheduleRecurringJob } from "@/lib/billing-webhook";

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

export async function POST(_request: Request, { params }: { params: Promise<{ agreementId: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await getTenantId(orgId);
  const { agreementId } = await params;

  const agreement = await prisma.signedAgreement.findFirst({
    where: signedAgreementWhere(tenantId, { id: agreementId }),
    select: { id: true, paymentStatus: true },
  });
  if (!agreement) return NextResponse.json({ error: "Invoice not found in this company" }, { status: 404 });
  if (agreement.paymentStatus === "SUCCEEDED") return NextResponse.json({ error: "This invoice is already marked paid" }, { status: 409 });

  await prisma.signedAgreement.update({
    where: { id: agreement.id },
    data: { paymentStatus: "SUCCEEDED", status: "SIGNED" },
  });

  // Payment was collected outside the app (Stripe directly), so this manual action is what now
  // stands in for the webhook trigger that used to auto-schedule the next recurring visit.
  await scheduleRecurringJob(agreement.id);

  return NextResponse.json({ success: true });
}
