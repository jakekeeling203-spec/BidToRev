import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { signedAgreementWhere } from "@/lib/tenant";
import { scheduleRecurringJob } from "@/lib/billing-webhook";

export async function POST(request: Request, { params }: { params: Promise<{ agreementId: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Authentication and an active organization are required" }, { status: 401 });

  const body = await request.json().catch(() => null) as { signatureName?: string; signatureImage?: string; accepted?: boolean; agreementText?: string } | null;
  const { signatureName, signatureImage, accepted, agreementText } = body ?? {};

  if (!signatureName?.trim() || accepted !== true) {
    return NextResponse.json({ error: "Signature and acceptance of the service agreement are required" }, { status: 400 });
  }
  if (!signatureImage?.startsWith("data:image/png;base64,") || signatureImage.length > 2_000_000) {
    return NextResponse.json({ error: "A drawn signature is required" }, { status: 400 });
  }
  if (!agreementText?.trim() || agreementText.length > 4_000) {
    return NextResponse.json({ error: "The service agreement text is required" }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({ where: { clerkOrgId: orgId }, select: { tenantId: true } });
  if (!tenant) return NextResponse.json({ error: "Organization is not connected to a CRM tenant" }, { status: 403 });

  const { agreementId } = await params;
  const agreement = await prisma.signedAgreement.findFirst({
    where: signedAgreementWhere(tenant.tenantId, { id: agreementId }),
    select: { id: true, interval: true },
  });
  if (!agreement) return NextResponse.json({ error: "Invoice not found in this organization" }, { status: 404 });

  await prisma.signedAgreement.update({
    where: { id: agreement.id },
    data: {
      signatureName: signatureName.trim(),
      signatureImage,
      signedAt: new Date(),
      notes: agreementText.trim(),
      status: "SIGNED",
    },
  });

  // A recurring plan's next visit goes on the calendar as soon as the customer signs, not gated on payment.
  if (agreement.interval !== "ONE_TIME") await scheduleRecurringJob(agreement.id);

  return NextResponse.json({ success: true });
}
