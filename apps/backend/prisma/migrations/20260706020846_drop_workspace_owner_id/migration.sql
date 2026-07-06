-- DropForeignKey
ALTER TABLE "core"."Workspace" DROP CONSTRAINT "Workspace_ownerId_fkey";

-- DropIndex
DROP INDEX "core"."Workspace_ownerId_idx";

-- AlterTable
ALTER TABLE "core"."Workspace" DROP COLUMN "ownerId";

