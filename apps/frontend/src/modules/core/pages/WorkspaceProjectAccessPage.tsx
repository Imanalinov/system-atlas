// Собирает экран доступа к проектам: правило workspace, список проектов, настройки выбранного и подтверждение ограничений.

import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { canManageInvitations } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { ProjectAccessDetails } from '../components/project-access/ProjectAccessDetails';
import { ProjectAccessList } from '../components/project-access/ProjectAccessList';
import { WorkspaceDefaultAccessCard } from '../components/project-access/WorkspaceDefaultAccessCard';
import { useWorkspaceProjectAccess } from '../hooks/useWorkspaceProjectAccess';
import { countMembersWithoutExplicitProjectAccess } from '../projectAccess';

export function WorkspaceProjectAccessPage() {
  const { t } = useTranslation('core');
  const { workspaceId = '' } = useParams();
  const {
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
    cancelRestriction,
  } = useWorkspaceProjectAccess(workspaceId);

  if (!loading && workspace && !canManageInvitations(workspace.role)) {
    return <Navigate to=".." replace />;
  }

  const selectedProject =
    overview?.projects.find((project) => project.id === selectedProjectId) ??
    overview?.projects[0] ??
    null;
  const affectedInheritedProjects =
    overview?.projects.filter((project) => project.accessMode === 'INHERIT')
      .length ?? 0;
  const pendingProject =
    pendingRestriction?.kind === 'project'
      ? overview?.projects.find(
          (project) => project.id === pendingRestriction.projectId,
        )
      : null;
  const membersLosingProjectAccess =
    pendingProject && overview
      ? countMembersWithoutExplicitProjectAccess(
          pendingProject,
          members,
          overview,
        )
      : 0;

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

          <WorkspaceDefaultAccessCard
            value={overview.defaultProjectAccess}
            busy={busy}
            onChange={updateWorkspaceDefault}
          />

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
                <ProjectAccessList
                  projects={overview.projects}
                  selectedProjectId={selectedProject?.id}
                  defaultProjectAccess={overview.defaultProjectAccess}
                  onSelect={setSelectedProjectId}
                />

                {selectedProject ? (
                  <ProjectAccessDetails
                    project={selectedProject}
                    overview={overview}
                    members={members}
                    busy={busy}
                    onModeChange={(value) =>
                      updateProjectMode(selectedProject.id, value)
                    }
                    onGroupAccessChange={(groupId, allowed) =>
                      setGroupAccess(selectedProject.id, groupId, allowed)
                    }
                    onMemberAccessChange={(userId, allowed) =>
                      setMemberAccess(selectedProject.id, userId, allowed)
                    }
                  />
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
          onOpenChange={(open) => !open && cancelRestriction()}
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
