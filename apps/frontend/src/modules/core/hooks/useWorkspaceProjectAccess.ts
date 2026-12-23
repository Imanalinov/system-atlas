// Загружает правила доступа к проектам workspace и сохраняет их изменения; ограничения требуют подтверждения.

import { useCallback, useEffect, useState } from 'react';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canManageInvitations } from '@/shared/types/roles';
import { mainApi } from '../api';
import { projectIsWorkspaceWide } from '../projectAccess';
import type {
  ProjectAccessMode,
  Workspace,
  WorkspaceAccessOverview,
  WorkspaceDefaultProjectAccess,
  WorkspaceMember,
} from '../types';

export type PendingRestriction =
  | { kind: 'workspace'; value: WorkspaceDefaultProjectAccess }
  | { kind: 'project'; projectId: string; value: ProjectAccessMode };

export function useWorkspaceProjectAccess(workspaceId: string) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [overview, setOverview] = useState<WorkspaceAccessOverview | null>(
    null,
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingRestriction, setPendingRestriction] =
    useState<PendingRestriction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const workspaceData = await mainApi.getWorkspace(workspaceId);
      setWorkspace(workspaceData);
      if (canManageInvitations(workspaceData.role)) {
        const [memberData, accessData] = await Promise.all([
          mainApi.getMembers(workspaceId),
          mainApi.getAccessOverview(workspaceId),
        ]);
        setMembers(memberData);
        setOverview(accessData);
        setSelectedProjectId((current) =>
          accessData.projects.some((project) => project.id === current)
            ? current
            : (accessData.projects[0]?.id ?? null),
        );
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const updateWorkspaceDefault = (value: WorkspaceDefaultProjectAccess) => {
    if (!overview || value === overview.defaultProjectAccess) return;
    if (value === 'EXPLICIT') {
      setPendingRestriction({ kind: 'workspace', value });
      return;
    }
    run(() => mainApi.updateDefaultProjectAccess(workspaceId, value));
  };

  const updateProjectMode = (projectId: string, value: ProjectAccessMode) => {
    if (!overview) return;
    const project = overview.projects.find((item) => item.id === projectId);
    if (!project || value === project.accessMode) return;
    const nextIsWorkspaceWide =
      value === 'ALL_MEMBERS' ||
      (value === 'INHERIT' && overview.defaultProjectAccess === 'ALL_MEMBERS');
    if (
      projectIsWorkspaceWide(project, overview.defaultProjectAccess) &&
      !nextIsWorkspaceWide
    ) {
      setPendingRestriction({ kind: 'project', projectId, value });
      return;
    }
    run(() => mainApi.updateProjectAccessMode(projectId, value));
  };

  const confirmRestriction = async () => {
    if (!pendingRestriction) return;
    if (pendingRestriction.kind === 'workspace') {
      await run(() =>
        mainApi.updateDefaultProjectAccess(
          workspaceId,
          pendingRestriction.value,
        ),
      );
    } else {
      await run(() =>
        mainApi.updateProjectAccessMode(
          pendingRestriction.projectId,
          pendingRestriction.value,
        ),
      );
    }
    setPendingRestriction(null);
  };

  // Прямой доступ и доступ группы включаются чекбоксом, поэтому добавление и удаление — одно действие.
  const setGroupAccess = (
    projectId: string,
    groupId: string,
    allowed: boolean,
  ) =>
    run(() =>
      allowed
        ? mainApi.addProjectGroupAccess(projectId, groupId)
        : mainApi.removeProjectGroupAccess(projectId, groupId),
    );

  const setMemberAccess = (
    projectId: string,
    userId: string,
    allowed: boolean,
  ) =>
    run(() =>
      allowed
        ? mainApi.addProjectMemberAccess(projectId, userId)
        : mainApi.removeProjectMemberAccess(projectId, userId),
    );

  return {
    workspace,
    members,
    overview,
    selectedProjectId,
    setSelectedProjectId,
    error,
    loading,
    busy,
    pendingRestriction,
    updateWorkspaceDefault,
    updateProjectMode,
    setGroupAccess,
    setMemberAccess,
    confirmRestriction,
    cancelRestriction: () => setPendingRestriction(null),
  };
}
