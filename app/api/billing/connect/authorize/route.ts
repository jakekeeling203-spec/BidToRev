import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { resolveTenantId, isOrgAdmin } from "@/lib/clerk-tenant";

export async function GET(request: Request) {
  const { userId, orgId, orgRole } = await auth();
  if (!userId || !orgId) return NextResponse.redirect(new URL("/sign-in", request.url));
  if (!isOrgAdmin(orgRole)) return NextResponse.redirect(new URL("/", request.url));

  const clientId = process.env.STRIPE_CONNECT_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "Stripe Connect is not configured for this app" }, { status: 500 });
  }

  await resolveTenantId(orgId);

  const state = crypto.randomUUID();
  const redirectUri = new URL("/api/billing/connect/callback", request.url).toString();
  const authorizeUrl = new URL("https://connect.stripe.com/oauth/authorize");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("scope", "read_write");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set("stripe_connect_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return response;
}
