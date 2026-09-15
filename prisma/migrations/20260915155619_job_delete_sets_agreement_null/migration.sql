-- DropForeignKey
ALTER TABLE "signed_agreements" DROP CONSTRAINT "signed_agreements_tenant_id_jobId_fkey";

-- AddForeignKey
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_tenant_id_jobId_fkey" FOREIGN KEY ("tenant_id", "jobId") REFERENCES "jobs"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;
