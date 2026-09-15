-- CreateEnum
CREATE TYPE "EstimateStatus" AS ENUM ('DRAFT', 'SENT', 'APPROVED', 'DECLINED');

-- AlterTable
ALTER TABLE "signed_agreements" ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "sentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "estimates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "jobId" TEXT,
    "title" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "oneTimeQuoteCents" INTEGER,
    "quarterlyQuoteCents" INTEGER,
    "biAnnualQuoteCents" INTEGER,
    "annualQuoteCents" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "status" "EstimateStatus" NOT NULL DEFAULT 'DRAFT',
    "signatureName" TEXT,
    "signatureImage" TEXT,
    "approvedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_EstimateServices" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_EstimateServices_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "estimates_tenant_id_idx" ON "estimates"("tenant_id");

-- CreateIndex
CREATE INDEX "estimates_customerId_idx" ON "estimates"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "estimates_tenant_id_id_key" ON "estimates"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "estimates_tenant_id_jobId_key" ON "estimates"("tenant_id", "jobId");

-- CreateIndex
CREATE INDEX "_EstimateServices_B_index" ON "_EstimateServices"("B");

-- AddForeignKey
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_tenant_id_customerId_fkey" FOREIGN KEY ("tenant_id", "customerId") REFERENCES "customers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_tenant_id_jobId_fkey" FOREIGN KEY ("tenant_id", "jobId") REFERENCES "jobs"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EstimateServices" ADD CONSTRAINT "_EstimateServices_A_fkey" FOREIGN KEY ("A") REFERENCES "estimates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EstimateServices" ADD CONSTRAINT "_EstimateServices_B_fkey" FOREIGN KEY ("B") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
