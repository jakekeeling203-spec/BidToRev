import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export type ClerkTenantContext = {
  authUserId: string;
  clerkOrgId: string;
  clerkOrgRole: string | null;
};

export async function requireClerkTenantContext(): Promise<ClerkTenantContext> {
  const { userId, orgId, orgRole } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  if (!orgId) {
    redirect("/select-organization");
  }

  return {
    authUserId: userId,
    clerkOrgId: orgId,
    clerkOrgRole: orgRole ?? null,
  };
}

export function isOrgAdmin(orgRole: string | null | undefined): boolean {
  return orgRole === "org:admin";
}

function tenantSlug(orgId: string) {
  return `org-${orgId.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 42)}`;
}

export async function resolveTenantId(orgId: string): Promise<string> {
  const organization = await (await clerkClient()).organizations.getOrganization({ organizationId: orgId });
  const tenant = await prisma.tenant.upsert({
    where: { clerkOrgId: orgId },
    create: { clerkOrgId: orgId, name: organization.name, slug: tenantSlug(orgId) },
    update: { name: organization.name },
    select: { tenantId: true },
  });
  return tenant.tenantId;
}
