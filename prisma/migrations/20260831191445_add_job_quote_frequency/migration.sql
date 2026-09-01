-- AlterEnum
ALTER TYPE "BillingFrequency" ADD VALUE 'ONE_TIME';

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "quoteFrequency" "BillingFrequency" NOT NULL DEFAULT 'ONE_TIME';
