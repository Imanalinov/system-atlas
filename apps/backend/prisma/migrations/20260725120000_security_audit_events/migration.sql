-- Добавляет append-only журнал security-sensitive административных действий.
CREATE TYPE "core"."SecurityAuditAction" AS ENUM (
  'WORKSPACE_MEMBER_ROLE_CHANGED',
  'WORKSPACE_MEMBER_REMOVED',
  'WORKSPACE_PROJECT_ACCESS_DEFAULT_CHANGED',
  'WORKSPACE_GROUP_CREATED',
  'WORKSPACE_GROUP_UPDATED',
  'WORKSPACE_GROUP_DELETED',
  'WORKSPACE_GROUP_MEMBER_ADDED',
  'WORKSPACE_GROUP_MEMBER_REMOVED',
  'PROJECT_ACCESS_MODE_CHANGED',
  'PROJECT_MEMBER_ACCESS_GRANTED',
  'PROJECT_MEMBER_ACCESS_REVOKED',
  'PROJECT_GROUP_ACCESS_GRANTED',
  'PROJECT_GROUP_ACCESS_REVOKED',
  'DIAGRAM_PUBLISHED',
  'DIAGRAM_UNPUBLISHED',
  'DIAGRAM_PUBLIC_ID_ROTATED'
);

CREATE TABLE "core"."SecurityAuditEvent" (
  "id" UUID NOT NULL,
  "actorId" UUID NOT NULL,
  "action" "core"."SecurityAuditAction" NOT NULL,
  "workspaceId" UUID NOT NULL,
  "resourceType" TEXT NOT NULL,
  "resourceId" UUID NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SecurityAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SecurityAuditEvent_workspaceId_createdAt_idx"
ON "core"."SecurityAuditEvent"("workspaceId", "createdAt");

CREATE INDEX "SecurityAuditEvent_actorId_createdAt_idx"
ON "core"."SecurityAuditEvent"("actorId", "createdAt");

CREATE INDEX "SecurityAuditEvent_resourceType_resourceId_createdAt_idx"
ON "core"."SecurityAuditEvent"("resourceType", "resourceId", "createdAt");
