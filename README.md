This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Tenant security

Business records are scoped by `tenantId`. Server-side reads and writes must obtain the tenant from the authenticated session and use the guards in `lib/tenant.ts`; never accept a tenant ID from a URL, form, or client component as an authorization decision.

The Prisma schema uses composite foreign keys for tenant-owned relationships, preventing a job or agreement from referencing a customer or technician belonging to another company. Apply the tenant isolation migration before using production data:

```bash
npx prisma migrate deploy
```

Use TLS for the database connection in deployed environments, and keep `DATABASE_URL` server-only.

## Stripe setup

Stripe powers two things in BidToRev: saving a card on file (`SetupIntent`), and collecting payment when a job is marked complete and the customer signs (`PaymentIntent` + Stripe's Payment Element, with card, Apple Pay, and Google Pay support). BidToRev never stores card numbers or CVCs; only Stripe customer, payment-method, and payment-intent IDs.

There are two ways a company connects Stripe, both from the app's **Payments** tab → Stripe setup:

### Stripe Connect (recommended — one click, no keys to copy)

This requires a one-time **platform** setup by whoever runs this CRM (not per company):

1. In your own Stripe Dashboard, go to **Settings → Connect**, get set up as a platform, and copy the **Client ID** (`ca_...`).
2. In Connect settings, add an OAuth redirect URI: `http://localhost:3000/api/billing/connect/callback` (plus your production URL later).
3. Create **one webhook endpoint** listening to events **on connected accounts**, pointing at `/api/billing/webhook`, subscribed to `setup_intent.succeeded`, `setup_intent.setup_failed`, `payment_intent.succeeded`, `payment_intent.payment_failed`. Copy its signing secret.
4. Add to `.env`:
   ```env
   STRIPE_SECRET_KEY=sk_test_...          # your platform's own secret key
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_CONNECT_CLIENT_ID=ca_...
   STRIPE_WEBHOOK_SECRET=whsec_...        # the Connect webhook's signing secret
   ```

Once these four values are set, every company just clicks **"Connect with Stripe"** on the Payments tab, signs in (or creates an account) on Stripe's hosted page, and is redirected straight back — connected. For local development, forward Connect events with the Stripe CLI:

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook
```

### Manual setup (fallback)

If Connect isn't configured, or a company prefers not to use it, the Payments tab also offers a "connect manually" option: paste in a Secret key and Publishable key from your own [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys), then add a webhook endpoint using the per-company URL shown there (`/api/billing/webhook/<tenantId>`), subscribed to the same four events, and paste back its signing secret. Forward events locally with:

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook/<tenantId>
```

Until a company completes either path, card-on-file and the payment screen show a clear "Connect Stripe in Payments settings" message instead of failing silently.

To have Apple Pay / Google Pay actually appear as tap-to-pay options on the payment screen, enable those payment methods for your Stripe account under **Settings → Payment methods**, and verify your domain for Apple Pay under **Settings → Payment methods → Apple Pay** if serving over a custom domain.

## Authentication setup

BidToRev uses Clerk Organizations. Each Clerk organization represents one CRM tenant, and a user can belong to multiple organizations.

1. Create a Clerk application and enable Organizations.
2. Copy `.env.example` to `.env.local` and add the Clerk publishable and secret keys.
3. Create or map each Clerk organization to a `Tenant.clerkOrgId` value.
4. Apply migrations with `npx prisma migrate deploy`.
5. Start the app with `npm run dev` and visit `/sign-in`.

The root dashboard is protected by `proxy.ts`. Server code should call `requireClerkTenantContext()` from `lib/clerk-tenant.ts`, resolve the returned `clerkOrgId` to the internal tenant, and then use the tenant guards in `lib/tenant.ts` for database access.
This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
