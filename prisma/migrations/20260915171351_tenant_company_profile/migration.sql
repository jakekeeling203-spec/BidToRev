-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "addressLine1" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "defaultPaymentTermsDays" INTEGER NOT NULL DEFAULT 14,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "website" TEXT;
