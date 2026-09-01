import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";

export type TenantStripeContext = {
  client: Stripe;
  options: { stripeAccount?: string };
};

export async function resolveTenantStripeContext(tenantId: string): Promise<TenantStripeContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { tenantId },
    select: { stripeConnectedAccountId: true, stripeSecretKey: true },
  });

  if (tenant?.stripeConnectedAccountId) {
    const platformSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!platformSecretKey) return null;
    return { client: getStripeClient(platformSecretKey), options: { stripeAccount: tenant.stripeConnectedAccountId } };
  }

  if (tenant?.stripeSecretKey) {
    return { client: getStripeClient(tenant.stripeSecretKey), options: {} };
  }

  return null;
}
