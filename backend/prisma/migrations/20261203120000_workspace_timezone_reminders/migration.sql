-- AlterTable
ALTER TABLE "WorkSpace" ADD COLUMN     "last_reminder_date" DATE,
ADD COLUMN     "reminder_time" TEXT DEFAULT '10:00',
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC';
