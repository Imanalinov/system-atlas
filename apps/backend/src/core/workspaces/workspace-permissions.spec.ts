// Проверяет полную матрицу действий workspace для каждой роли.
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { canPerform, WORKSPACE_ACTIONS } from './workspace-permissions';

const { OWNER, ADMIN, MEMBER, VIEWER } = WorkspaceRole;

describe('workspace permissions matrix', () => {
  const expectedRoles = {
    viewWorkspace: [OWNER, ADMIN, MEMBER, VIEWER],
    renameWorkspace: [OWNER, ADMIN],
    deleteWorkspace: [OWNER],
    manageMembers: [OWNER, ADMIN],
    manageInvitations: [OWNER, ADMIN],
    manageGroups: [OWNER, ADMIN],
    manageProjectAccess: [OWNER, ADMIN],
    createProject: [OWNER, ADMIN],
    updateProject: [OWNER, ADMIN],
    deleteProject: [OWNER, ADMIN],
    editDiagrams: [OWNER, ADMIN, MEMBER],
    editBlockPresets: [OWNER, ADMIN, MEMBER],
  } as const satisfies typeof WORKSPACE_ACTIONS;

  it.each(Object.entries(expectedRoles))(
    '%s permits only its allowlisted roles',
    (action, allowedRoles) => {
      for (const role of Object.values(WorkspaceRole)) {
        expect(canPerform(role, action as keyof typeof WORKSPACE_ACTIONS)).toBe(
          (allowedRoles as readonly WorkspaceRole[]).includes(role),
        );
      }
    },
  );

  it('requires an explicit expectation for every action', () => {
    expect(Object.keys(expectedRoles).sort()).toEqual(
      Object.keys(WORKSPACE_ACTIONS).sort(),
    );
  });
});
