// Регрессия: выключение workspace-default немедленно отзывает неявный доступ у старых и новых участников.

import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
  WorkspaceRole,
} from '../../../generated/prisma/enums';
import { canAccessProject } from './project-access';

describe('dynamic project access', () => {
  const memberContext = {
    role: WorkspaceRole.MEMBER,
    workspaceDefault: WorkspaceDefaultProjectAccess.ALL_MEMBERS,
    projectMode: ProjectAccessMode.INHERIT,
    hasDirectGrant: false,
    hasGroupGrant: false,
  };

  it('revokes implicit access after workspace default is disabled for existing and new users', () => {
    expect(canAccessProject(memberContext)).toBe(true);

    const existingUserAfterSwitch = {
      ...memberContext,
      workspaceDefault: WorkspaceDefaultProjectAccess.EXPLICIT,
    };
    expect(canAccessProject(existingUserAfterSwitch)).toBe(false);

    const newUserAfterSwitch = { ...existingUserAfterSwitch };
    expect(canAccessProject(newUserAfterSwitch)).toBe(false);
  });

  it('keeps explicit direct/group grants and owner/admin access', () => {
    const restricted = {
      ...memberContext,
      workspaceDefault: WorkspaceDefaultProjectAccess.EXPLICIT,
    };
    expect(canAccessProject({ ...restricted, hasDirectGrant: true })).toBe(true);
    expect(canAccessProject({ ...restricted, hasGroupGrant: true })).toBe(true);
    expect(
      canAccessProject({ ...restricted, role: WorkspaceRole.ADMIN }),
    ).toBe(true);
  });
});
