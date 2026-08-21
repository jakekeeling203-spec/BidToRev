import type { Prisma } from "@/app/generated/prisma/client";

export type TenantSession = {
  authUserId: string;
  tenantId: string;
  role: "STAFF" | "TECHNICIAN" | "ADMINISTRATOR";
};

export class TenantAccessError extends Error {
  constructor(message = "Tenant access denied") {
    super(message);
    this.name = "TenantAccessError";
  }
}

export function requireTenantSession(session: TenantSession | null | undefined): TenantSession {
  if (!session?.authUserId || !session.tenantId || !session.role) {
    throw new TenantAccessError();
  }

  return session;
}

export function requireTenantMatch(session: TenantSession, requestedTenantId: string): void {
  requireTenantSession(session);

  if (!requestedTenantId || requestedTenantId !== session.tenantId) {
    throw new TenantAccessError();
  }
}

export function tenantWhere(tenantId: string): Prisma.TenantWhereInput {
  return tenantFilter(tenantId);
}

function tenantFilter(tenantId: string): { tenantId: string } {
  if (!tenantId) {
    throw new TenantAccessError("A tenant scope is required");
  }

  return { tenantId };
}

export function customerWhere(
  tenantId: string,
  where: Prisma.CustomerWhereInput = {},
): Prisma.CustomerWhereInput {
  return { AND: [tenantFilter(tenantId), where] };
}

export function jobWhere(
  tenantId: string,
  where: Prisma.JobWhereInput = {},
): Prisma.JobWhereInput {
  return { AND: [tenantFilter(tenantId), where] };
}

export function signedAgreementWhere(
  tenantId: string,
  where: Prisma.SignedAgreementWhereInput = {},
): Prisma.SignedAgreementWhereInput {
  return { AND: [tenantFilter(tenantId), where] };
}

export function withTenant<T extends Record<string, unknown>>(tenantId: string, data: T): T & { tenantId: string } {
  if (!tenantId) {
    throw new TenantAccessError("A tenant scope is required");
  }

  return { ...data, tenantId };
}
