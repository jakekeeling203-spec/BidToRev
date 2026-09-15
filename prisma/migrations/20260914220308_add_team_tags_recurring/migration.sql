-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "lead_source" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "recurring_source_id" TEXT;

-- AlterTable
ALTER TABLE "signed_agreements" ADD COLUMN     "interval" "BillingFrequency" NOT NULL DEFAULT 'ONE_TIME';

-- CreateIndex
CREATE INDEX "jobs_recurring_source_id_idx" ON "jobs"("recurring_source_id");
