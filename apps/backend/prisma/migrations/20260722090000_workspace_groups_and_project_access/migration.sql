-- Добавляет workspace-default, project overrides, группы и явные grants.
CREATE TYPE "core"."WorkspaceDefaultProjectAccess" AS ENUM ('ALL_MEMBERS', 'EXPLICIT');
CREATE TYPE "core"."ProjectAccessMode" AS ENUM ('INHERIT', 'ALL_MEMBERS', 'RESTRICTED');

ALTER TABLE "core"."Workspace"
ADD COLUMN "defaultProjectAccess" "core"."WorkspaceDefaultProjectAccess" NOT NULL DEFAULT 'ALL_MEMBERS';

ALTER TABLE "core"."Project"
ADD COLUMN "accessMode" "core"."ProjectAccessMode" NOT NULL DEFAULT 'INHERIT';

CREATE TABLE "core"."WorkspaceGroup" (
  "id" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkspaceGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "core"."WorkspaceGroupMember" (
  "id" UUID NOT NULL,
  "groupId" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkspaceGroupMember_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "core"."ProjectMemberAccess" (
  "id" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectMemberAccess_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "core"."ProjectGroupAccess" (
  "id" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "groupId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectGroupAccess_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WorkspaceGroup_workspaceId_name_key" ON "core"."WorkspaceGroup"("workspaceId", "name");
CREATE INDEX "WorkspaceGroup_workspaceId_idx" ON "core"."WorkspaceGroup"("workspaceId");
CREATE UNIQUE INDEX "WorkspaceGroupMember_groupId_userId_key" ON "core"."WorkspaceGroupMember"("groupId", "userId");
CREATE INDEX "WorkspaceGroupMember_workspaceId_userId_idx" ON "core"."WorkspaceGroupMember"("workspaceId", "userId");
CREATE UNIQUE INDEX "ProjectMemberAccess_projectId_userId_key" ON "core"."ProjectMemberAccess"("projectId", "userId");
CREATE INDEX "ProjectMemberAccess_workspaceId_userId_idx" ON "core"."ProjectMemberAccess"("workspaceId", "userId");
CREATE UNIQUE INDEX "ProjectGroupAccess_projectId_groupId_key" ON "core"."ProjectGroupAccess"("projectId", "groupId");
CREATE INDEX "ProjectGroupAccess_groupId_idx" ON "core"."ProjectGroupAccess"("groupId");

ALTER TABLE "core"."WorkspaceGroup" ADD CONSTRAINT "WorkspaceGroup_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "core"."Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."WorkspaceGroupMember" ADD CONSTRAINT "WorkspaceGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "core"."WorkspaceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."WorkspaceGroupMember" ADD CONSTRAINT "WorkspaceGroupMember_workspaceId_userId_fkey" FOREIGN KEY ("workspaceId", "userId") REFERENCES "core"."WorkspaceMember"("workspaceId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."ProjectMemberAccess" ADD CONSTRAINT "ProjectMemberAccess_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "core"."Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."ProjectMemberAccess" ADD CONSTRAINT "ProjectMemberAccess_workspaceId_userId_fkey" FOREIGN KEY ("workspaceId", "userId") REFERENCES "core"."WorkspaceMember"("workspaceId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."ProjectGroupAccess" ADD CONSTRAINT "ProjectGroupAccess_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "core"."Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core"."ProjectGroupAccess" ADD CONSTRAINT "ProjectGroupAccess_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "core"."WorkspaceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
