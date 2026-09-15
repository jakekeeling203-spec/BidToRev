import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { deleteJobPhoto } from "@/lib/supabase-storage";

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

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id, photoId } = await params;
  const tenantId = await getTenantId(orgId);

  const photo = await prisma.jobPhoto.findFirst({ where: { tenantId, jobId: id, id: photoId }, select: { id: true, storagePath: true } });
  if (!photo) return NextResponse.json({ error: "Photo not found on this job" }, { status: 404 });

  try {
    await deleteJobPhoto(photo.storagePath);
  } catch {
    // storage object may already be gone; still remove the DB record below
  }

  await prisma.jobPhoto.delete({ where: { id: photo.id } });

  return NextResponse.json({ success: true });
}
