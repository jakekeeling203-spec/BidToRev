import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { signedAgreementWhere } from "@/lib/tenant";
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

export async function POST(_request: Request, { params }: { params: Promise<{ agreementId: string }> }) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can terminate service plans" }, { status: 403 });

  const tenantId = await getTenantId(orgId);
  const { agreementId } = await params;

  const agreement = await prisma.signedAgreement.findFirst({
    where: signedAgreementWhere(tenantId, { id: agreementId }),
    select: { id: true, status: true },
  });
  if (!agreement) return NextResponse.json({ error: "Service plan not found in this company" }, { status: 404 });
  if (agreement.status === "VOIDED") return NextResponse.json({ error: "This service plan is already terminated" }, { status: 409 });

  await prisma.signedAgreement.update({ where: { id: agreement.id }, data: { status: "VOIDED" } });

  return NextResponse.json({ success: true });
}
