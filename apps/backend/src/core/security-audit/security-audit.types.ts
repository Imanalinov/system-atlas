// Описывает безопасный контракт append-only security audit событий.

import {
  ProjectAccessMode,
  SecurityAuditAction,
  WorkspaceDefaultProjectAccess,
  WorkspaceRole,
} from '../../../generated/prisma/enums';

type AuditMetadataByAction = {
  [SecurityAuditAction.WORKSPACE_MEMBER_ROLE_CHANGED]: {
    previousRole: WorkspaceRole;
    nextRole: WorkspaceRole;
  };
  [SecurityAuditAction.WORKSPACE_MEMBER_REMOVED]: {
    removedRole: WorkspaceRole;
  };
  [SecurityAuditAction.WORKSPACE_PROJECT_ACCESS_DEFAULT_CHANGED]: {
    nextAccess: WorkspaceDefaultProjectAccess;
  };
  [SecurityAuditAction.WORKSPACE_GROUP_CREATED]: null;
  [SecurityAuditAction.WORKSPACE_GROUP_UPDATED]: null;
  [SecurityAuditAction.WORKSPACE_GROUP_DELETED]: null;
  [SecurityAuditAction.WORKSPACE_GROUP_MEMBER_ADDED]: {
    memberId: string;
  };
  [SecurityAuditAction.WORKSPACE_GROUP_MEMBER_REMOVED]: {
    memberId: string;
  };
  [SecurityAuditAction.PROJECT_ACCESS_MODE_CHANGED]: {
    nextMode: ProjectAccessMode;
  };
  [SecurityAuditAction.PROJECT_MEMBER_ACCESS_GRANTED]: {
    memberId: string;
  };
  [SecurityAuditAction.PROJECT_MEMBER_ACCESS_REVOKED]: {
    memberId: string;
  };
  [SecurityAuditAction.PROJECT_GROUP_ACCESS_GRANTED]: {
    groupId: string;
  };
  [SecurityAuditAction.PROJECT_GROUP_ACCESS_REVOKED]: {
    groupId: string;
  };
  [SecurityAuditAction.DIAGRAM_PUBLISHED]: null;
  [SecurityAuditAction.DIAGRAM_UNPUBLISHED]: null;
  [SecurityAuditAction.DIAGRAM_PUBLIC_ID_ROTATED]: null;
};

export type SecurityAuditInput<
  TAction extends SecurityAuditAction = SecurityAuditAction,
> = {
  actorId: string;
  action: TAction;
  workspaceId: string;
  resourceType:
    | 'workspace'
    | 'workspaceMember'
    | 'workspaceGroup'
    | 'project'
    | 'diagram';
  resourceId: string;
  metadata: AuditMetadataByAction[TAction];
};
