-- Add an auth identity that can belong to multiple companies.
CREATE TYPE "CustomerStatus" AS ENUM ('CURRENT', 'FORMER');
CREATE TYPE "CardOnFileStatus" AS ENUM ('NOT_SET', 'PENDING', 'READY', 'FAILED');
CREATE TYPE "PaymentStatus" AS ENUM ('NOT_STARTED', 'REQUIRES_ACTION', 'SUCCEEDED', 'FAILED');

ALTER TABLE "customers"
  ADD COLUMN "status" "CustomerStatus" NOT NULL DEFAULT 'CURRENT',
  ADD COLUMN "address_line_1" TEXT,
  ADD COLUMN "address_line_2" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "postal_code" TEXT,
  ADD COLUMN "stripe_customer_id" TEXT,
  ADD COLUMN "default_payment_method_id" TEXT,
  ADD COLUMN "card_on_file_status" "CardOnFileStatus" NOT NULL DEFAULT 'NOT_SET';

CREATE UNIQUE INDEX "customers_stripe_customer_id_key" ON "customers"("stripe_customer_id");

ALTER TABLE "jobs" ADD CONSTRAINT "jobs_tenant_id_id_key" UNIQUE ("tenant_id", "id");
ALTER TABLE "signed_agreements"
  ADD COLUMN "jobId" TEXT,
  ADD COLUMN "amountCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "signatureName" TEXT,
  ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN "stripe_payment_intent_id" TEXT;

CREATE UNIQUE INDEX "signed_agreements_stripe_payment_intent_id_key" ON "signed_agreements"("stripe_payment_intent_id");
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_tenant_id_jobId_fkey"
  FOREIGN KEY ("tenant_id", "jobId") REFERENCES "jobs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "tenants" ADD COLUMN "clerk_org_id" TEXT;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "tenants" WHERE "clerk_org_id" IS NULL) THEN
    RAISE EXCEPTION 'Every tenant must be mapped to a Clerk organization before this migration can finish';
  END IF;
END $$;

ALTER TABLE "tenants" ALTER COLUMN "clerk_org_id" SET NOT NULL;
CREATE UNIQUE INDEX "tenants_clerk_org_id_key" ON "tenants"("clerk_org_id");

CREATE TABLE "auth_users" (
    "id" TEXT NOT NULL,
    "auth_subject" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "auth_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tenant_memberships" (
    "id" TEXT NOT NULL,
    "auth_user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tenant_memberships_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "auth_users_auth_subject_key" ON "auth_users"("auth_subject");
CREATE UNIQUE INDEX "auth_users_email_key" ON "auth_users"("email");
CREATE UNIQUE INDEX "tenant_memberships_auth_user_id_tenant_id_key" ON "tenant_memberships"("auth_user_id", "tenant_id");
CREATE INDEX "tenant_memberships_tenant_id_idx" ON "tenant_memberships"("tenant_id");

ALTER TABLE "tenant_memberships" ADD CONSTRAINT "tenant_memberships_auth_user_id_fkey"
  FOREIGN KEY ("auth_user_id") REFERENCES "auth_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tenant_memberships" ADD CONSTRAINT "tenant_memberships_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "users_tenant_id_id_key" ON "users"("tenant_id", "id");
CREATE UNIQUE INDEX "customers_tenant_id_id_key" ON "customers"("tenant_id", "id");

ALTER TABLE "jobs" DROP CONSTRAINT "jobs_customerId_fkey";
ALTER TABLE "jobs" DROP CONSTRAINT "jobs_assignedToId_fkey";
ALTER TABLE "signed_agreements" DROP CONSTRAINT "signed_agreements_customerId_fkey";

ALTER TABLE "jobs" ADD CONSTRAINT "jobs_tenant_id_customerId_fkey"
  FOREIGN KEY ("tenant_id", "customerId") REFERENCES "customers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_tenant_id_assignedToId_fkey"
  FOREIGN KEY ("tenant_id", "assignedToId") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_tenant_id_customerId_fkey"
  FOREIGN KEY ("tenant_id", "customerId") REFERENCES "customers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
