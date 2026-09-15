import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId, isOrgAdmin } from "@/lib/clerk-tenant";

function maskSecret(value: string | null) {
  if (!value) return null;
  return `${value.slice(0, 3)}••••${value.slice(-4)}`;
}

export async function GET(request: Request) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });

  const tenantId = await resolveTenantId(orgId);
  const tenant = await prisma.tenant.findUnique({
    where: { tenantId },
    select: { stripeConnectedAccountId: true, stripeSecretKey: true, stripePublishableKey: true, stripeWebhookSecret: true },
  });

  const webhookUrl = `${new URL(request.url).origin}/api/billing/webhook/${tenantId}`;
  const connectAuthorizeUrl = "/api/billing/connect/authorize";
  const connectAvailable = Boolean(process.env.STRIPE_CONNECT_CLIENT_ID);

  const mode = tenant?.stripeConnectedAccountId ? "connect" : tenant?.stripeSecretKey ? "manual" : "none";

  return NextResponse.json({
    mode,
    connected: mode !== "none",
    connectAvailable,
    connectAuthorizeUrl,
    connectedAccountId: tenant?.stripeConnectedAccountId ?? null,
    publishableKey: mode === "connect" ? (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? null) : (tenant?.stripePublishableKey ?? null),
    secretKeyMasked: maskSecret(tenant?.stripeSecretKey ?? null),
    webhookSecretMasked: maskSecret(tenant?.stripeWebhookSecret ?? null),
    webhookUrl,
  });
}

export async function POST(request: Request) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can change billing settings" }, { status: 403 });

  const body = await request.json().catch(() => null) as { secretKey?: string; publishableKey?: string; webhookSecret?: string } | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const secretKey = body.secretKey?.trim();
  const publishableKey = body.publishableKey?.trim();
  const webhookSecret = body.webhookSecret?.trim();

  if (secretKey && !secretKey.startsWith("sk_")) return NextResponse.json({ error: "Secret key should start with sk_" }, { status: 400 });
  if (publishableKey && !publishableKey.startsWith("pk_")) return NextResponse.json({ error: "Publishable key should start with pk_" }, { status: 400 });
  if (webhookSecret && !webhookSecret.startsWith("whsec_")) return NextResponse.json({ error: "Webhook secret should start with whsec_" }, { status: 400 });

  const tenantId = await resolveTenantId(orgId);
  await prisma.tenant.update({
    where: { tenantId },
    data: {
      ...(secretKey ? { stripeSecretKey: secretKey } : {}),
      ...(publishableKey ? { stripePublishableKey: publishableKey } : {}),
      ...(webhookSecret ? { stripeWebhookSecret: webhookSecret } : {}),
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE() {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.json({ error: "Sign in and select a company first" }, { status: 401 });
  if (!isOrgAdmin(orgRole)) return NextResponse.json({ error: "Only a company admin can change billing settings" }, { status: 403 });

  const tenantId = await resolveTenantId(orgId);
  await prisma.tenant.update({
    where: { tenantId },
    data: { stripeConnectedAccountId: null, stripeSecretKey: null, stripePublishableKey: null, stripeWebhookSecret: null },
  });

  return NextResponse.json({ success: true });
}
