import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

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
