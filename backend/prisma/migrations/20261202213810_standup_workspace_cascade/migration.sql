-- DropForeignKey
ALTER TABLE "Standup" DROP CONSTRAINT "Standup_workspace_id_fkey";

-- AddForeignKey
ALTER TABLE "Standup" ADD CONSTRAINT "Standup_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "WorkSpace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
