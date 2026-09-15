import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { uploadJobPhoto } from "@/lib/supabase-storage";

const MAX_BYTES = 8 * 1024 * 1024;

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

function extensionFor(file: File) {
  const fromName = file.name.split(".").pop();
  if (fromName && fromName.length <= 5) return fromName.toLowerCase();
  return file.type.split("/")[1] ?? "jpg";
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  const photos = await prisma.jobPhoto.findMany({ where: { tenantId, jobId: id }, orderBy: { createdAt: "desc" }, select: { id: true, url: true, caption: true, createdAt: true } });
  return NextResponse.json({ photos });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const { id } = await params;
  const tenantId = await getTenantId(orgId);

  const job = await prisma.job.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!job) return NextResponse.json({ error: "Job not found in this company" }, { status: 404 });

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const caption = formData?.get("caption");

  if (!(file instanceof File)) return NextResponse.json({ error: "A photo file is required" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Only image files are supported" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photos must be 8MB or smaller" }, { status: 400 });

  try {
    const storagePath = `${tenantId}/${id}/${crypto.randomUUID()}.${extensionFor(file)}`;
    const url = await uploadJobPhoto(storagePath, file);
    const photo = await prisma.jobPhoto.create({
      data: { tenantId, jobId: id, storagePath, url, caption: typeof caption === "string" && caption.trim() ? caption.trim() : null },
      select: { id: true, url: true, caption: true, createdAt: true },
    });
    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not upload photo" }, { status: 500 });
  }
}
