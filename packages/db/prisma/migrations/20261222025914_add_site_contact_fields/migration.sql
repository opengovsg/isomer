-- AlterTable
ALTER TABLE "User" ADD COLUMN     "designation" TEXT,
ADD COLUMN     "detailsConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "jobFunctions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "ResourcePermission" ADD COLUMN     "isMainPoc" BOOLEAN NOT NULL DEFAULT false;
