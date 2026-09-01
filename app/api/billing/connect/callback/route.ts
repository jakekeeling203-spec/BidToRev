import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/clerk-tenant";
import { getStripeClient } from "@/lib/stripe";

function closerResponse(status: "connected" | "error") {
  const html = `<!doctype html><html><body><script>
(function () {
  var status = ${JSON.stringify(status)};
  if (window.opener) {
    window.opener.postMessage({ source: "stripe-connect", status: status }, window.location.origin);
    window.close();
  } else {
    window.location.href = "/?tab=payments&stripe=" + status;
  }
})();
</script>${status === "connected" ? "Stripe connected. You can close this window." : "Could not connect Stripe. You can close this window and try again."}</body></html>`;

  const response = new NextResponse(html, { headers: { "Content-Type": "text/html" } });
  response.cookies.delete("stripe_connect_state");
  return response;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const { userId, orgId } = await auth();
  if (!userId || !orgId) return NextResponse.redirect(new URL("/sign-in", request.url));

  const stateCookie = request.cookies.get("stripe_connect_state")?.value;

  if (oauthError || !code || !state || !stateCookie || state !== stateCookie) {
    return closerResponse("error");
  }

  const platformSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!platformSecretKey) {
    return closerResponse("error");
  }

  try {
    const tenantId = await resolveTenantId(orgId);
    const stripe = getStripeClient(platformSecretKey);
    const tokenResponse = await stripe.oauth.token({ grant_type: "authorization_code", code });

    if (!tokenResponse.stripe_user_id) throw new Error("Stripe did not return a connected account id");

    await prisma.tenant.update({ where: { tenantId }, data: { stripeConnectedAccountId: tokenResponse.stripe_user_id } });

    return closerResponse("connected");
  } catch {
    return closerResponse("error");
  }
}
