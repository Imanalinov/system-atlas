// Показывает и изменяет workspace-default, project overrides, direct и group grants.

import { FolderLock, ShieldCheck, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canManageInvitations } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import type {
  ProjectAccessMode,
  ProjectAccessOverviewItem,
  Workspace,
  WorkspaceAccessOverview,
  WorkspaceDefaultProjectAccess,
  WorkspaceMember,
} from '../types';

type PendingRestriction =
  | { kind: 'workspace'; value: WorkspaceDefaultProjectAccess }
  | { kind: 'project'; projectId: string; value: ProjectAccessMode };

const projectIsWorkspaceWide = (
  project: ProjectAccessOverviewItem,
  workspaceDefault: WorkspaceDefaultProjectAccess,
) =>
  project.accessMode === 'ALL_MEMBERS' ||
  (project.accessMode === 'INHERIT' && workspaceDefault === 'ALL_MEMBERS');

export function WorkspaceProjectAccessPage() {
  const { t } = useTranslation('core');
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [overview, setOverview] = useState<WorkspaceAccessOverview | null>(null);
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

  if (!loading && workspace && !canManageInvitations(workspace.role)) {
    return <Navigate to=".." replace />;
  }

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
    if (value === 'EXPLICIT') {
      setPendingRestriction({ kind: 'workspace', value });
      return;
    }
    run(() => mainApi.updateDefaultProjectAccess(workspaceId, value));
  };

  const updateProjectMode = (projectId: string, value: ProjectAccessMode) => {
    if (value === 'RESTRICTED') {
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

  const memberSources = (
    project: ProjectAccessOverviewItem,
    member: WorkspaceMember,
  ) => {
    if (member.role === 'OWNER' || member.role === 'ADMIN') {
      return [t('projectAccess.sourceAdmin')];
    }
    if (
      overview &&
      projectIsWorkspaceWide(project, overview.defaultProjectAccess)
    ) {
      return [t('projectAccess.sourceWorkspace')];
    }
    const sources: string[] = [];
    if (project.directMemberIds.includes(member.userId)) {
      sources.push(t('projectAccess.sourceDirect'));
    }
    for (const group of overview?.groups ?? []) {
      if (
        project.groupIds.includes(group.id) &&
        group.memberIds.includes(member.userId)
      ) {
        sources.push(group.name);
      }
    }
    return sources;
  };

  return (
    <div>
      <PageHeader
        backLink={{
          to: '..',
          label: t('settings.back'),
        }}
        eyebrow={t('projectAccess.eyebrow')}
        title={t('projectAccess.title')}
        description={t('projectAccess.description')}
      />
      <StatusMessage message={error} tone="error" />
      {overview ? (
        <Card className="mb-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4" />
              {t('projectAccess.workspaceDefault')}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-[minmax(0,1fr)_240px] md:items-center">
            <p className="text-muted-foreground text-sm">
              {t('projectAccess.workspaceDefaultDescription')}
            </p>
            <Select
              value={overview.defaultProjectAccess}
              disabled={busy}
              onValueChange={(value) =>
                updateWorkspaceDefault(value as WorkspaceDefaultProjectAccess)
              }
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL_MEMBERS">
                  {t('projectAccess.allMembers')}
                </SelectItem>
                <SelectItem value="EXPLICIT">
                  {t('projectAccess.explicitOnly')}
                </SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4">
        {overview?.projects.map((project) => (
          <Card key={project.id}>
            <CardHeader className="gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderLock className="size-4" />
                {project.name}
              </CardTitle>
              <Select
                value={project.accessMode}
                disabled={busy}
                onValueChange={(value) =>
                  updateProjectMode(project.id, value as ProjectAccessMode)
                }
              >
                <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INHERIT">
                    {t('projectAccess.inherit')}
                  </SelectItem>
                  <SelectItem value="ALL_MEMBERS">
                    {t('projectAccess.allMembers')}
                  </SelectItem>
                  <SelectItem value="RESTRICTED">
                    {t('projectAccess.restricted')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="grid gap-5">
              <section>
                <p className="mb-2 text-sm font-medium">
                  {t('projectAccess.directMembers')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {members.map((member) => {
                    const automatic =
                      member.role === 'OWNER' || member.role === 'ADMIN';
                    return (
                      <label
                        key={member.userId}
                        className="flex items-center gap-2 rounded-md border p-2.5 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={
                            automatic ||
                            project.directMemberIds.includes(member.userId)
                          }
                          disabled={busy || automatic}
                          onChange={(event) =>
                            run(() =>
                              event.target.checked
                                ? mainApi.addProjectMemberAccess(
                                    project.id,
                                    member.userId,
                                  )
                                : mainApi.removeProjectMemberAccess(
                                    project.id,
                                    member.userId,
                                  ),
                            )
                          }
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {member.name} · {member.role}
                        </span>
                        <span className="flex flex-wrap justify-end gap-1">
                          {memberSources(project, member).map((source) => (
                            <Badge key={source} variant="outline">
                              {source}
                            </Badge>
                          ))}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
              <section>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <UsersRound className="size-4" />
                  {t('projectAccess.groups')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {overview.groups.map((group) => (
                    <label
                      key={group.id}
                      className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={project.groupIds.includes(group.id)}
                        disabled={busy}
                        onChange={(event) =>
                          run(() =>
                            event.target.checked
                              ? mainApi.addProjectGroupAccess(project.id, group.id)
                              : mainApi.removeProjectGroupAccess(
                                  project.id,
                                  group.id,
                                ),
                          )
                        }
                      />
                      {group.name}
                    </label>
                  ))}
                  {overview.groups.length === 0 ? (
                    <span className="text-muted-foreground text-sm">
                      {t('projectAccess.noGroups')}
                    </span>
                  ) : null}
                </div>
              </section>
            </CardContent>
          </Card>
        ))}
      </div>

      {pendingRestriction ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPendingRestriction(null)}
          title={t('projectAccess.restrictConfirmTitle')}
          description={t('projectAccess.restrictConfirmDescription')}
          confirmLabel={t('projectAccess.restrictConfirm')}
          destructive
          onConfirm={confirmRestriction}
        />
      ) : null}
    </div>
  );
}
