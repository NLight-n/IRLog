-- AlterTable
ALTER TABLE "WorkItem" ADD COLUMN "pacsLinks" JSONB;

-- AlterTable
ALTER TABLE "ProcedureLog" ADD COLUMN "procedurePacsLink" JSONB,
ADD COLUMN "preProcedurePacsLinks" JSONB,
ADD COLUMN "followUpPacsLinks" JSONB,
ADD COLUMN "workItemId" INTEGER;
