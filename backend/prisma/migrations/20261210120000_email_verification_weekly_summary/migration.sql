-- AlterTable
ALTER TABLE "User" ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false;

-- Accounts that existed before verification was added keep working without re-verifying.
UPDATE "User" SET "email_verified" = true;

-- AlterTable
ALTER TABLE "WorkSpace" ADD COLUMN     "last_summary_date" DATE;
