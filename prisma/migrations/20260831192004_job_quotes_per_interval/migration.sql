/*
  Warnings:

  - You are about to drop the column `quoteFrequency` on the `jobs` table. All the data in the column will be lost.
  - You are about to drop the column `quotedAmountCents` on the `jobs` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "jobs" DROP COLUMN "quoteFrequency",
DROP COLUMN "quotedAmountCents",
ADD COLUMN     "annualQuoteCents" INTEGER,
ADD COLUMN     "biAnnualQuoteCents" INTEGER,
ADD COLUMN     "oneTimeQuoteCents" INTEGER,
ADD COLUMN     "quarterlyQuoteCents" INTEGER;
