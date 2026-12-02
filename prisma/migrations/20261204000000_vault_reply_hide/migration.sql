-- AlterTable
ALTER TABLE "VaultMessage" ADD COLUMN "replyToId" TEXT,
ADD COLUMN "hiddenFor" TEXT[] DEFAULT ARRAY[]::TEXT[];
