-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('NOT_DUE', 'PENDING', 'PAID', 'FAILED');

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "commissionRate" DOUBLE PRECISION,
ADD COLUMN     "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stripeAccountId" TEXT;

-- AlterTable
ALTER TABLE "VendorOrder" ADD COLUMN     "commissionAmount" INTEGER,
ADD COLUMN     "commissionRate" DOUBLE PRECISION,
ADD COLUMN     "paidOutAt" TIMESTAMP(3),
ADD COLUMN     "payoutAmount" INTEGER,
ADD COLUMN     "payoutStatus" "PayoutStatus" NOT NULL DEFAULT 'NOT_DUE',
ADD COLUMN     "stripeTransferId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_stripeAccountId_key" ON "Vendor"("stripeAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "VendorOrder_stripeTransferId_key" ON "VendorOrder"("stripeTransferId");

-- CreateIndex
CREATE INDEX "VendorOrder_vendorId_payoutStatus_idx" ON "VendorOrder"("vendorId", "payoutStatus");

