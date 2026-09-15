-- DropForeignKey
ALTER TABLE "estimates" DROP CONSTRAINT "estimates_tenant_id_jobId_fkey";

-- DropForeignKey
ALTER TABLE "signed_agreements" DROP CONSTRAINT "signed_agreements_tenant_id_jobId_fkey";

-- AddForeignKey
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_tenant_id_jobId_fkey" FOREIGN KEY ("tenant_id", "jobId") REFERENCES "jobs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_tenant_id_jobId_fkey" FOREIGN KEY ("tenant_id", "jobId") REFERENCES "jobs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
