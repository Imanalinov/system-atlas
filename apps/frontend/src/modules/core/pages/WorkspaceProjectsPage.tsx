// Отвечает за список проектов внутри выбранного workspace.

import { Lock, Network, Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import {
  NewDiagramDialog,
  type NewDiagramTemplateKey,
} from '@/directions/diagrams/components/NewDiagramDialog';
import { PageHeader } from '../components/PageHeader';
import { ProjectSettingsDialog } from '../components/ProjectSettingsDialog';
import { getProjectTypeMeta } from '../projectTypeMeta';
import { mainApi } from '../api';
import type { Project, Workspace } from '../types';

export function WorkspaceProjectsPage() {
  const { t } = useTranslation(['core', 'common']);
  const { workspaceId = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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
    return t('projects.updatedDate', { date: date.toLocaleDateString('en-CA') });
  };
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [openingProjectId, setOpeningProjectId] = useState<string | null>(null);
  const [settingsProject, setSettingsProject] = useState<Project | null>(null);
  // Контекст-меню по карточке проекта: переименование и удаление.
  const [renameProject, setRenameProject] = useState<Project | null>(null);
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  // Превью первой диаграммы проекта (data URL, обложка); ключ — projectId.
  const [previews, setPreviews] = useState<Record<string, string | null>>({});
  // Количество диаграмм в проекте; ключ — projectId.
  const [counts, setCounts] = useState<Record<string, number>>({});

  const canCreate = canCreateProject(workspace?.role);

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

  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    setIsCreateDialogOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Подтягиваем обложку (превью первой диаграммы) и счётчик диаграмм каждого проекта,
  // отдельно от основной загрузки, не блокируя список.
  useEffect(() => {
    if (!projects.length) return;
    let active = true;

    Promise.all(
      projects.map(async (project) => {
        try {
          const diagrams = await mainApi.getDiagrams(project.id);
          return [project.id, diagrams[0]?.previewImage ?? null, diagrams.length] as const;
        } catch {
          return [project.id, null, 0] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      setPreviews((prev) => ({
        ...prev,
        ...Object.fromEntries(entries.map(([id, preview]) => [id, preview])),
      }));
      setCounts((prev) => ({
        ...prev,
        ...Object.fromEntries(entries.map(([id, , count]) => [id, count])),
      }));
    });

    return () => {
      active = false;
    };
  }, [projects]);

  // Быстрый старт: создаёт проект + диаграмму и сразу открывает редактор (без формы).
  const createDiagramProject = async (templateKey?: NewDiagramTemplateKey) => {
    if (!workspace) return;

    setError('');
    setIsCreating(true);
    try {
      // Имя проекта не передаём — backend присвоит имя по умолчанию ("Unnamed N").
      const project = await mainApi.createProject(workspaceId, {
        type: 'DIAGRAM',
      });
      const diagram = await mainApi.createDiagram(project.id, {
        name: templateKey ? 'Card payment flow' : 'Untitled 1',
        templateKey,
      });
      navigate(`/diagrams/editor/${diagram.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsCreating(false);
    }
  };

  // Клик по проекту открывает редактор его первой диаграммы; если диаграмм нет — создаёт пустую.
  const openProjectCanvas = async (project: Project) => {
    setError('');
    setOpeningProjectId(project.id);
    try {
      const diagrams = await mainApi.getDiagrams(project.id);
      const target = diagrams[0] ?? (await mainApi.createDiagram(project.id, { name: 'Untitled 1' }));
      navigate(`/diagrams/editor/${target.id}`);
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
              onClick={() => setIsCreateDialogOpen(true)}
              disabled={isCreating || isLoading}
            >
              <Plus />
              {isCreating ? t('common:action.creating') : t('projects.newDiagram')}
            </Button>
          ) : null
        }
      />

      <StatusMessage message={error} tone="error" />

      {isLoading ? <p className="text-muted-foreground text-sm">{t('projects.loading')}</p> : null}

      {!isLoading && !projects.length ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
          <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-xl">
            <Network className="size-6" />
          </span>
          <div className="grid gap-1">
            <p className="font-medium">{t('projects.emptyTitle')}</p>
            <p className="text-muted-foreground text-sm">
              {canCreate ? (
                t('projects.emptyCta')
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
              onClick={() => setIsCreateDialogOpen(true)}
              disabled={isCreating}
            >
              <Plus />
              {isCreating ? t('common:action.creating') : t('projects.newDiagram')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {projects.length ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => {
            const typeMeta = getProjectTypeMeta(project.type);
            const TypeIcon = typeMeta.icon;

            const isOpening = openingProjectId === project.id;
            const preview = previews[project.id];
            const count = counts[project.id];
            const countLabel = count === undefined ? null : t('projects.diagrams', { count });

            // modal=false: иначе цепочка ContextMenu→Dialog (rename/delete) оставляет
            // pointer-events:none на body после закрытия диалога и блокирует клики.
            return (
              <ContextMenu key={project.id} modal={false}>
                <ContextMenuTrigger asChild>
                  <div className="group relative">
                    <button
                      type="button"
                      onClick={() => openProjectCanvas(project)}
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
                          {typeMeta.label}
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
                                  .join(' · ') || t('projects.openHint')}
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
            setProjects((prev) => prev.filter((item) => item.id !== deleted.id));
          }}
        />
      ) : null}

      <NewDiagramDialog
        open={isCreateDialogOpen}
        pending={isCreating}
        onOpenChange={setIsCreateDialogOpen}
        onCreate={createDiagramProject}
      />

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
            const updated = await mainApi.updateProject(renameProject.id, { name });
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
            setProjects((prev) => prev.filter((item) => item.id !== deleteProject.id));
          }}
        />
      ) : null}
    </>
  );
}
