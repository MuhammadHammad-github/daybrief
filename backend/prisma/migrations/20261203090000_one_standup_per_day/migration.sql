-- AlterTable
ALTER TABLE "Standup" ADD COLUMN     "date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "Standup_user_id_workspace_id_date_key" ON "Standup"("user_id", "workspace_id", "date");
