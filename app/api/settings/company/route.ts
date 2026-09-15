import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId, isOrgAdmin } from "@/lib/clerk-tenant";

export async function PATCH(request: Request) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can change company settings" }, { status: 403 });

  const body = await request.json().catch(() => null) as { phone?: string; email?: string; addressLine1?: string; city?: string; state?: string; postalCode?: string; website?: string; defaultPaymentTermsDays?: number } | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  if (body.email && !/^\S+@\S+\.\S+$/.test(body.email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (body.website && !/^https?:\/\/\S+\.\S+/.test(body.website)) return NextResponse.json({ error: "Website should be a full URL, like https://example.com" }, { status: 400 });

  const paymentTerms = body.defaultPaymentTermsDays;
  if (paymentTerms !== undefined && (!Number.isInteger(paymentTerms) || paymentTerms < 0 || paymentTerms > 365)) {
    return NextResponse.json({ error: "Payment terms must be a whole number of days between 0 and 365" }, { status: 400 });
  }

  const tenantId = await resolveTenantId(orgId);
  await prisma.tenant.update({
    where: { tenantId },
    data: {
      phone: body.phone?.trim() || null,
      email: body.email?.trim() || null,
      addressLine1: body.addressLine1?.trim() || null,
      city: body.city?.trim() || null,
      state: body.state?.trim() || null,
      postalCode: body.postalCode?.trim() || null,
      website: body.website?.trim() || null,
      ...(paymentTerms !== undefined ? { defaultPaymentTermsDays: paymentTerms } : {}),
    },
  });

  return NextResponse.json({ success: true });
}
