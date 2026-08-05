// Проверяет вычисление итоговой видимости проекта для всех источников доступа.

import { describe, expect, it } from 'vitest';
import {
  countEffectiveProjectMembers,
  countMembersWithoutExplicitProjectAccess,
  memberCanOpenProject,
  projectIsWorkspaceWide,
} from './projectAccess';
import type {
  ProjectAccessOverviewItem,
  WorkspaceAccessOverview,
  WorkspaceMember,
} from './types';

const members: WorkspaceMember[] = [
  {
    userId: 'owner',
    name: 'Owner',
    email: 'owner@example.com',
    role: 'OWNER',
  },
  {
    userId: 'admin',
    name: 'Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
  },
  {
    userId: 'direct',
    name: 'Direct',
    email: 'direct@example.com',
    role: 'MEMBER',
  },
  {
    userId: 'group',
    name: 'Group member',
    email: 'group@example.com',
    role: 'VIEWER',
  },
  {
    userId: 'none',
    name: 'No access',
    email: 'none@example.com',
    role: 'MEMBER',
  },
];

const project: ProjectAccessOverviewItem = {
  id: 'project',
  name: 'Payment API',
  accessMode: 'INHERIT',
  directMemberIds: ['direct'],
  groupIds: ['payments'],
};

const overview: WorkspaceAccessOverview = {
  defaultProjectAccess: 'EXPLICIT',
  projects: [project],
  groups: [
    {
      id: 'payments',
      name: 'Payments',
      memberIds: ['group'],
    },
  ],
};

describe('project access model', () => {
  it('treats inherited ALL_MEMBERS as workspace-wide access', () => {
    expect(projectIsWorkspaceWide(project, 'ALL_MEMBERS')).toBe(true);
    expect(countEffectiveProjectMembers(project, members, {
      ...overview,
      defaultProjectAccess: 'ALL_MEMBERS',
    })).toBe(members.length);
  });

  it('keeps explicit project ALL_MEMBERS workspace-wide', () => {
    expect(
      projectIsWorkspaceWide(
        {
          ...project,
          accessMode: 'ALL_MEMBERS',
        },
        'EXPLICIT',
      ),
    ).toBe(true);
  });

  it('combines automatic, direct and group access for a restricted project', () => {
    expect(memberCanOpenProject(project, members[0], overview)).toBe(true);
    expect(memberCanOpenProject(project, members[2], overview)).toBe(true);
    expect(memberCanOpenProject(project, members[3], overview)).toBe(true);
    expect(memberCanOpenProject(project, members[4], overview)).toBe(false);
    expect(countEffectiveProjectMembers(project, members, overview)).toBe(4);
  });

  it('counts only non-admin members who would lose workspace-wide access', () => {
    expect(
      countMembersWithoutExplicitProjectAccess(project, members, overview),
    ).toBe(1);
  });
});
