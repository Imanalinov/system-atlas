// Показывает итоговую видимость проектов и изменяет workspace-default, project overrides, direct и group grants.

import {
  Check,
  ChevronRight,
  FolderLock,
  ShieldCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/utils';
import { canManageInvitations } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';
import {
  countEffectiveProjectMembers,
  countMembersWithoutExplicitProjectAccess,
  memberHasAutomaticProjectAccess,
  projectIsWorkspaceWide,
} from '../projectAccess';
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

export function WorkspaceProjectAccessPage() {
  const { t } = useTranslation('core');
  const { workspaceId = '' } = useParams();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [overview, setOverview] = useState<WorkspaceAccessOverview | null>(null);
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
      (value === 'INHERIT' &&
        overview.defaultProjectAccess === 'ALL_MEMBERS');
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

  const memberSources = (
    project: ProjectAccessOverviewItem,
    member: WorkspaceMember,
  ) => {
    if (memberHasAutomaticProjectAccess(member)) {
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

  const selectedProject =
    overview?.projects.find((project) => project.id === selectedProjectId) ??
    overview?.projects[0] ??
    null;
  const selectedProjectIsWorkspaceWide = Boolean(
    selectedProject &&
      overview &&
      projectIsWorkspaceWide(selectedProject, overview.defaultProjectAccess),
  );
  const editableMembers = members.filter(
    (member) => !memberHasAutomaticProjectAccess(member),
  );
  const effectiveMemberCount = selectedProject && overview
    ? countEffectiveProjectMembers(selectedProject, members, overview)
    : 0;
  const affectedInheritedProjects =
    overview?.projects.filter((project) => project.accessMode === 'INHERIT')
      .length ?? 0;
  const pendingProject =
    pendingRestriction?.kind === 'project'
      ? overview?.projects.find(
          (project) => project.id === pendingRestriction.projectId,
        )
      : null;
  const membersLosingProjectAccess = pendingProject && overview
    ? countMembersWithoutExplicitProjectAccess(
        pendingProject,
        members,
        overview,
      )
    : 0;

  const projectSummary = (project: ProjectAccessOverviewItem) => {
    if (project.accessMode === 'INHERIT') {
      return t('projectAccess.projectSummaryInherited', {
        access:
          overview?.defaultProjectAccess === 'ALL_MEMBERS'
            ? t('projectAccess.allMembersShort')
            : t('projectAccess.selectedOnlyShort'),
      });
    }
    return project.accessMode === 'ALL_MEMBERS'
      ? t('projectAccess.allMembersShort')
      : t('projectAccess.selectedOnlyShort');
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
        <>
          <section className="border-primary/20 bg-primary/5 mb-5 flex items-start gap-3 rounded-xl border p-4">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium">
                {t('projectAccess.rolesTitle')}
              </p>
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                {t('projectAccess.rolesDescription')}
              </p>
            </div>
          </section>

          <Card className="mb-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4" aria-hidden="true" />
                {t('projectAccess.workspaceDefault')}
              </CardTitle>
              <p className="text-muted-foreground text-sm">
                {t('projectAccess.workspaceDefaultDescription')}
              </p>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <button
                type="button"
                aria-pressed={overview.defaultProjectAccess === 'ALL_MEMBERS'}
                disabled={busy}
                className={cn(
                  'hover:bg-accent/30 focus-visible:border-ring focus-visible:ring-ring/50 relative rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60',
                  overview.defaultProjectAccess === 'ALL_MEMBERS' &&
                    'border-primary bg-primary/5',
                )}
                onClick={() => updateWorkspaceDefault('ALL_MEMBERS')}
              >
                <span className="flex items-start justify-between gap-4">
                  <span>
                    <strong className="block text-sm font-medium">
                      {t('projectAccess.allMembers')}
                    </strong>
                    <span className="text-muted-foreground mt-1 block text-sm leading-relaxed">
                      {t('projectAccess.allMembersDescription')}
                    </span>
                  </span>
                  {overview.defaultProjectAccess === 'ALL_MEMBERS' ? (
                    <span className="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={overview.defaultProjectAccess === 'EXPLICIT'}
                disabled={busy}
                className={cn(
                  'hover:bg-accent/30 focus-visible:border-ring focus-visible:ring-ring/50 relative rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60',
                  overview.defaultProjectAccess === 'EXPLICIT' &&
                    'border-primary bg-primary/5',
                )}
                onClick={() => updateWorkspaceDefault('EXPLICIT')}
              >
                <span className="flex items-start justify-between gap-4">
                  <span>
                    <strong className="block text-sm font-medium">
                      {t('projectAccess.explicitOnly')}
                    </strong>
                    <span className="text-muted-foreground mt-1 block text-sm leading-relaxed">
                      {t('projectAccess.explicitOnlyDescription')}
                    </span>
                  </span>
                  {overview.defaultProjectAccess === 'EXPLICIT' ? (
                    <span className="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
              </button>
            </CardContent>
          </Card>

          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">
                  {t('projectAccess.projectsTitle')}
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {t('projectAccess.projectsDescription')}
                </p>
              </div>
              <Badge variant="secondary">
                {t('projectAccess.projectsCount', {
                  count: overview.projects.length,
                })}
              </Badge>
            </div>

            {overview.projects.length ? (
              <div className="bg-card overflow-hidden rounded-xl border lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
                <div className="border-b lg:border-r lg:border-b-0">
                  {overview.projects.map((project) => {
                    const selected = project.id === selectedProject?.id;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        aria-pressed={selected}
                        className={cn(
                          'hover:bg-accent/30 focus-visible:ring-ring/50 flex w-full items-center gap-3 border-b px-4 py-3.5 text-left outline-none last:border-b-0 focus-visible:ring-[3px] focus-visible:ring-inset',
                          selected && 'bg-accent/45',
                        )}
                        onClick={() => setSelectedProjectId(project.id)}
                      >
                        <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
                          <FolderLock
                            className="size-4"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-sm font-medium">
                            {project.name}
                          </strong>
                          <span className="text-muted-foreground mt-1 block truncate text-xs">
                            {projectSummary(project)}
                          </span>
                        </span>
                        <ChevronRight
                          className={cn(
                            'text-muted-foreground size-4 shrink-0 transition-transform',
                            selected && 'text-foreground translate-x-0.5',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>

                {selectedProject ? (
                  <div className="min-w-0 p-5 md:p-6">
                    <div className="mb-5">
                      <h2 className="text-lg font-semibold">
                        {selectedProject.name}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {t('projectAccess.projectRuleDescription')}
                      </p>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      {(
                        [
                          {
                            value: 'INHERIT',
                            label: t('projectAccess.inherit'),
                            description: t(
                              'projectAccess.inheritDescription',
                              {
                                access:
                                  overview.defaultProjectAccess ===
                                  'ALL_MEMBERS'
                                    ? t('projectAccess.allMembersShort')
                                    : t(
                                        'projectAccess.selectedOnlyShort',
                                      ),
                              },
                            ),
                          },
                          {
                            value: 'ALL_MEMBERS',
                            label: t('projectAccess.allMembersShort'),
                            description: t(
                              'projectAccess.projectAllDescription',
                            ),
                          },
                          {
                            value: 'RESTRICTED',
                            label: t('projectAccess.selectedOnlyShort'),
                            description: t(
                              'projectAccess.projectRestrictedDescription',
                            ),
                          },
                        ] satisfies Array<{
                          value: ProjectAccessMode;
                          label: string;
                          description: string;
                        }>
                      ).map((option) => {
                        const selected =
                          selectedProject.accessMode === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            disabled={busy}
                            className={cn(
                              'hover:bg-accent/30 focus-visible:border-ring focus-visible:ring-ring/50 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-60',
                              selected && 'border-primary bg-primary/5',
                            )}
                            onClick={() =>
                              updateProjectMode(
                                selectedProject.id,
                                option.value,
                              )
                            }
                          >
                            <span className="flex items-start justify-between gap-2">
                              <strong className="text-sm font-medium">
                                {option.label}
                              </strong>
                              {selected ? (
                                <Check
                                  className="text-primary size-4 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </span>
                            <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                              {option.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <section className="bg-muted/45 mt-5 flex items-start gap-3 rounded-xl p-4">
                      <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                        <ShieldCheck className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-medium">
                          {t('projectAccess.effectiveAccess')}
                        </p>
                        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                          {selectedProjectIsWorkspaceWide
                            ? t('projectAccess.effectiveAllDescription', {
                                source:
                                  selectedProject.accessMode === 'INHERIT'
                                    ? t('projectAccess.sourceWorkspaceRule')
                                    : t('projectAccess.sourceProjectRule'),
                              })
                            : t(
                                'projectAccess.effectiveRestrictedDescription',
                                {
                                  count: effectiveMemberCount,
                                  total: members.length,
                                },
                              )}
                        </p>
                      </div>
                    </section>

                    {!selectedProjectIsWorkspaceWide ? (
                      <div className="mt-6 grid gap-6">
                        <section>
                          <div className="mb-3">
                            <h3 className="flex items-center gap-2 text-sm font-medium">
                              <UsersRound
                                className="size-4"
                                aria-hidden="true"
                              />
                              {t('projectAccess.groups')}
                            </h3>
                            <p className="text-muted-foreground mt-1 text-xs">
                              {t('projectAccess.groupsDescription')}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {overview.groups.map((group) => (
                              <label
                                key={group.id}
                                className="hover:bg-accent/30 flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedProject.groupIds.includes(
                                    group.id,
                                  )}
                                  disabled={busy}
                                  onChange={(event) =>
                                    run(() =>
                                      event.target.checked
                                        ? mainApi.addProjectGroupAccess(
                                            selectedProject.id,
                                            group.id,
                                          )
                                        : mainApi.removeProjectGroupAccess(
                                            selectedProject.id,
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

                        <section>
                          <div className="mb-3">
                            <h3 className="flex items-center gap-2 text-sm font-medium">
                              <Users className="size-4" aria-hidden="true" />
                              {t('projectAccess.directMembers')}
                            </h3>
                            <p className="text-muted-foreground mt-1 text-xs">
                              {t('projectAccess.directMembersDescription')}
                            </p>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {editableMembers.map((member) => {
                              const sources = memberSources(
                                selectedProject,
                                member,
                              );
                              return (
                                <label
                                  key={member.userId}
                                  className="hover:bg-accent/30 flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedProject.directMemberIds.includes(
                                      member.userId,
                                    )}
                                    disabled={busy}
                                    onChange={(event) =>
                                      run(() =>
                                        event.target.checked
                                          ? mainApi.addProjectMemberAccess(
                                              selectedProject.id,
                                              member.userId,
                                            )
                                          : mainApi.removeProjectMemberAccess(
                                              selectedProject.id,
                                              member.userId,
                                            ),
                                      )
                                    }
                                  />
                                  <span className="min-w-0 flex-1">
                                    <strong className="block truncate font-medium">
                                      {member.name}
                                    </strong>
                                    <span className="text-muted-foreground block text-xs">
                                      {member.role}
                                    </span>
                                  </span>
                                  {sources.filter(
                                    (source) =>
                                      source !==
                                      t('projectAccess.sourceDirect'),
                                  ).length ? (
                                    <span className="flex min-w-0 flex-wrap justify-end gap-1">
                                      {sources
                                        .filter(
                                          (source) =>
                                            source !==
                                            t(
                                              'projectAccess.sourceDirect',
                                            ),
                                        )
                                        .map((source) => (
                                          <Badge
                                            key={source}
                                            variant="outline"
                                          >
                                            {source}
                                          </Badge>
                                        ))}
                                    </span>
                                  ) : null}
                                </label>
                              );
                            })}
                            {editableMembers.length === 0 ? (
                              <p className="text-muted-foreground text-sm">
                                {t('projectAccess.noEditableMembers')}
                              </p>
                            ) : null}
                          </div>
                        </section>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed p-8 text-center">
                <p className="font-medium">
                  {t('projectAccess.emptyProjects')}
                </p>
              </div>
            )}
          </section>
        </>
      ) : null}

      {pendingRestriction ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPendingRestriction(null)}
          title={t('projectAccess.restrictConfirmTitle')}
          description={
            pendingRestriction.kind === 'workspace'
              ? t('projectAccess.restrictWorkspaceConfirmDescription', {
                  count: affectedInheritedProjects,
                })
              : t('projectAccess.restrictProjectConfirmDescription', {
                  count: membersLosingProjectAccess,
                })
          }
          confirmLabel={t('projectAccess.restrictConfirm')}
          destructive
          onConfirm={confirmRestriction}
        />
      ) : null}
    </div>
  );
}
