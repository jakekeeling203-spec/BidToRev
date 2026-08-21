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

## Stripe card on file

Stripe card setup uses a `SetupIntent` and Stripe Elements. BidToRev stores only Stripe customer/payment-method IDs and card setup status; card numbers and CVCs never enter the app or database.

Add these server/client values to your local environment:

```env
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Configure your Stripe webhook endpoint as `/api/billing/webhook` and subscribe to `setup_intent.succeeded`, `setup_intent.setup_failed`, `payment_intent.succeeded`, and `payment_intent.payment_failed`. The webhook marks the customer card or signed service plan as ready, paid, or failed after Stripe confirms the result.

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
