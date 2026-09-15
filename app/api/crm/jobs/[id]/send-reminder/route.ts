import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getResendClient, REMINDER_FROM_ADDRESS } from "@/lib/resend";

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
}

async function getTenant(orgId: string) {
  const organization = await (await clerkClient()).organizations.getOrganization({ organizationId: orgId });
  return prisma.tenant.upsert({
    where: { clerkOrgId: orgId },
    create: { clerkOrgId: orgId, name: organization.name, slug: tenantSlug(orgId) },
    update: { name: organization.name },
    select: { tenantId: true, name: true },
  });
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id } = await params;
  const tenant = await getTenant(orgId);

  const job = await prisma.job.findFirst({
    where: { tenantId: tenant.tenantId, id },
    select: { id: true, title: true, address: true, scheduledAt: true, customer: { select: { name: true, email: true } } },
  });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });
  if (!job.customer.email) return NextResponse.json({ error: "This customer has no email on file" }, { status: 400 });

  const appointment = job.scheduledAt
    ? new Date(job.scheduledAt).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "an upcoming visit (time to be confirmed)";

  try {
    const resend = getResendClient();
    await resend.emails.send({
      from: REMINDER_FROM_ADDRESS,
      to: job.customer.email,
      subject: `Reminder: ${job.title} with ${tenant.name}`,
      html: `<p>Hi ${job.customer.name},</p><p>This is a reminder that ${tenant.name} has you scheduled for <strong>${job.title}</strong> on <strong>${appointment}</strong> at ${job.address}.</p><p>See you then!</p>`,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not send reminder email" }, { status: 500 });
  }

  await prisma.job.update({ where: { tenantId_id: { tenantId: tenant.tenantId, id } }, data: { reminderSentAt: new Date() } });

  return NextResponse.json({ success: true });
}
