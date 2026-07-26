// Отвечает за список проектов внутри выбранного workspace.

import { Lock, Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateProject } from '@/shared/types/roles';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import { RenameDialog } from '@/shared/ui/RenameDialog';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { PageHeader } from '../components/PageHeader';
import { ProjectSettingsDialog } from '../components/ProjectSettingsDialog';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';
import { useProjectDirections } from '../project-directions/projectDirectionsContext';
import type { ProjectCardData } from '../project-directions/projectDirection';

export function WorkspaceProjectsPage() {
  const { t } = useTranslation(['core', 'common']);
  const { workspaceId = '' } = useParams();
  const navigate = useNavigate();
  const projectDirections = useProjectDirections();
  const primaryDirection = projectDirections.primary;
  const PrimaryDirectionIcon = primaryDirection.icon;
  const translateDirectionKey = (
    key: string,
    options?: Record<string, unknown>,
  ) => t(key as never, options as never) as unknown as string;

  // Форматирует время последнего изменения проекта в относительный читаемый вид (локализованный).
  const formatUpdatedAt = (value?: string) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return t('projects.updatedJustNow');
    if (minutes < 60) return t('projects.updatedMinutes', { count: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return t('projects.updatedHours', { count: hours });
    const days = Math.round(hours / 24);
    if (days < 30) return t('projects.updatedDays', { count: days });
    return t('projects.updatedDate', {
      date: date.toLocaleDateString('en-CA'),
    });
  };
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [openingProjectId, setOpeningProjectId] = useState<string | null>(null);
  const [settingsProject, setSettingsProject] = useState<Project | null>(null);
  // Контекст-меню по карточке проекта: переименование и удаление.
  const [renameProject, setRenameProject] = useState<Project | null>(null);
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  // Direction-neutral данные карточек; ключ — projectId.
  const [cardData, setCardData] = useState<Record<string, ProjectCardData>>({});

  const canCreate =
    canCreateProject(workspace?.role) &&
    Boolean(primaryDirection.createProject);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [workspaceData, projectData] = await Promise.all([
        mainApi.getWorkspace(workspaceId),
        mainApi.getProjects(workspaceId),
      ]);
      setWorkspace(workspaceData);
      setProjects(projectData);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspaceId) load();
  }, [load, workspaceId]);

  // Каждое направление само загружает необязательные card data своего проекта.
  useEffect(() => {
    if (!projects.length) return;
    let active = true;

    Promise.all(
      projects.map(async (project) => {
        const direction = projectDirections.resolve(project.type);
        if (!direction?.loadCard) {
          return [project.id, {}] as const;
        }
        try {
          return [project.id, await direction.loadCard(project)] as const;
        } catch {
          return [project.id, {}] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      setCardData(Object.fromEntries(entries));
    });

    return () => {
      active = false;
    };
  }, [projectDirections, projects]);

  // Primary direction владеет созданием проекта и первого содержимого.
  const createPrimaryProject = async () => {
    if (!workspace || !primaryDirection.createProject) return;

    setError('');
    setIsCreating(true);
    try {
      navigate(await primaryDirection.createProject(workspaceId));
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsCreating(false);
    }
  };

  // Direction definition решает, какой экран и content открыть для типа проекта.
  const openProject = async (project: Project) => {
    const direction = projectDirections.resolve(project.type);
    if (!direction?.openProject) {
      setError(t('projects.unavailable'));
      return;
    }

    setError('');
    setOpeningProjectId(project.id);
    try {
      navigate(
        await direction.openProject(project, {
          canCreateContent:
            direction.canCreateContent?.(workspace?.role) ?? false,
        }),
      );
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setOpeningProjectId(null);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={t('projects.eyebrow')}
        title={workspace?.name ?? t('nav.projects')}
        description={
          workspace ? (
            <span className="inline-flex items-center gap-2">
              {t('projects.yourRole')}
              <Badge variant="secondary">{workspace.role}</Badge>
            </span>
          ) : null
        }
        action={
          canCreate ? (
            <Button
              type="button"
              onClick={createPrimaryProject}
              disabled={isCreating || isLoading}
            >
              <Plus />
              {isCreating
                ? t('common:action.creating')
                : translateDirectionKey(
                    primaryDirection.createLabelKey ??
                      'core:projects.newDiagram',
                  )}
            </Button>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      {isLoading ? (
        <p className="text-muted-foreground text-sm">{t('projects.loading')}</p>
      ) : null}

      {!isLoading && !projects.length ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
          <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-xl">
            <PrimaryDirectionIcon className="size-6" />
          </span>
          <div className="grid gap-1">
            <p className="font-medium">{t('projects.emptyTitle')}</p>
            <p className="text-muted-foreground text-sm">
              {canCreate ? (
                translateDirectionKey(
                  primaryDirection.emptyCtaKey ?? 'core:projects.emptyCta',
                )
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3.5" />
                  {t('projects.noPermission')}
                </span>
              )}
            </p>
          </div>
          {canCreate ? (
            <Button
              type="button"
              onClick={createPrimaryProject}
              disabled={isCreating}
            >
              <Plus />
              {isCreating
                ? t('common:action.creating')
                : translateDirectionKey(
                    primaryDirection.createLabelKey ??
                      'core:projects.newDiagram',
                  )}
            </Button>
          ) : null}
        </div>
      ) : null}

      {projects.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => {
            const direction = projectDirections.resolve(project.type);
            const TypeIcon = direction?.icon ?? primaryDirection.icon;

            const isOpening = openingProjectId === project.id;
            const projectCardData = cardData[project.id];
            const preview = projectCardData?.previewImage;
            const count = projectCardData?.itemCount;
            const countLabel =
              count === undefined || !direction?.itemCountKey
                ? null
                : translateDirectionKey(direction.itemCountKey, { count });
            const openHint = direction?.openProject
              ? t('projects.openHint')
              : t('projects.unavailable');

            // modal=false: иначе цепочка ContextMenu→Dialog (rename/delete) оставляет
            // pointer-events:none на body после закрытия диалога и блокирует клики.
            return (
              <ContextMenu key={project.id} modal={false}>
                <ContextMenuTrigger asChild>
                  <div className="group relative">
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      disabled={isOpening}
                      className="hover:border-primary/40 flex aspect-square w-full cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-colors disabled:cursor-default disabled:opacity-70"
                    >
                      <div className="bg-muted/30 relative flex flex-1 items-center justify-center overflow-hidden">
                        {preview ? (
                          <img
                            src={preview}
                            alt=""
                            loading="lazy"
                            className="size-full object-contain"
                          />
                        ) : (
                          <span className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
                            <TypeIcon className="size-6" />
                          </span>
                        )}
                      </div>
                      <div className="grid gap-1.5 border-t p-3">
                        <Badge variant="secondary" className="w-fit">
                          {direction
                            ? translateDirectionKey(direction.typeLabelKey)
                            : t('projects.unavailable')}
                        </Badge>
                        <div className="grid gap-1">
                          <strong className="line-clamp-1 text-sm font-medium">
                            {project.name}
                          </strong>
                          <span className="text-muted-foreground text-xs">
                            {isOpening
                              ? t('projects.opening')
                              : [countLabel, formatUpdatedAt(project.updatedAt)]
                                  .filter(Boolean)
                                  .join(' · ') || openHint}
                          </span>
                        </div>
                      </div>
                    </button>

                    {canCreate ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-foreground bg-background/80 absolute top-2 right-2 size-8 opacity-0 backdrop-blur-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                        aria-label={t('projects.settingsAria')}
                        onClick={() => setSettingsProject(project)}
                      >
                        <Settings className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                </ContextMenuTrigger>
                {canCreate ? (
                  <ContextMenuContent>
                    <ContextMenuItem onSelect={() => setRenameProject(project)}>
                      <Pencil />
                      {t('projects.rename')}
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                      variant="destructive"
                      onSelect={() => setDeleteProject(project)}
                    >
                      <Trash2 />
                      {t('projects.delete')}
                    </ContextMenuItem>
                  </ContextMenuContent>
                ) : null}
              </ContextMenu>
            );
          })}
        </div>
      ) : null}

      {settingsProject ? (
        <ProjectSettingsDialog
          project={settingsProject}
          role={workspace?.role}
          open={settingsProject !== null}
          onOpenChange={(open) => {
            if (!open) setSettingsProject(null);
          }}
          onUpdated={(updated) => {
            setProjects((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
          }}
          onDeleted={(deleted) => {
            setProjects((prev) =>
              prev.filter((item) => item.id !== deleted.id),
            );
          }}
        />
      ) : null}

      {renameProject ? (
        <RenameDialog
          open={renameProject !== null}
          onOpenChange={(open) => {
            if (!open) setRenameProject(null);
          }}
          title={t('projects.renameTitle')}
          label={t('common:field.name')}
          initialValue={renameProject.name}
          onSubmit={async (name) => {
            const updated = await mainApi.updateProject(renameProject.id, {
              name,
            });
            setProjects((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
          }}
        />
      ) : null}

      {deleteProject ? (
        <ConfirmDialog
          open={deleteProject !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteProject(null);
          }}
          title={t('projects.deleteTitle')}
          description={t('projects.deleteDescription')}
          confirmLabel={t('projects.delete')}
          busyLabel={t('projects.deleting')}
          destructive
          onConfirm={async () => {
            await mainApi.deleteProject(deleteProject.id);
            setProjects((prev) =>
              prev.filter((item) => item.id !== deleteProject.id),
            );
          }}
        />
      ) : null}
    </>
  );
}
